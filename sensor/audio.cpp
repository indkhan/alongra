// Process-tree render loopback and default communications microphone.
// The worker owns stdin. Losing that pipe ends capture even on a worker crash.
#define NOMINMAX
#include <windows.h>
#include <mmdeviceapi.h>
#include <audioclient.h>
#include <audioclientactivationparams.h>
#include <wrl.h>
#include <cstdio>
#include <io.h>
#include <fcntl.h>
#include <algorithm>
#include <array>
#include <deque>
using namespace Microsoft::WRL;

void check(HRESULT hr) { if (FAILED(hr)) throw hr; }
struct Activation final : RuntimeClass<RuntimeClassFlags<ClassicCom>, IActivateAudioInterfaceCompletionHandler, FtmBase> {
    HANDLE ready = CreateEventW(nullptr, TRUE, FALSE, nullptr);
    ~Activation() { CloseHandle(ready); }
    HRESULT STDMETHODCALLTYPE ActivateCompleted(IActivateAudioInterfaceAsyncOperation*) override {
        SetEvent(ready);
        return S_OK;
    }
};
ComPtr<IAudioClient> loopback(DWORD pid) {
    AUDIOCLIENT_ACTIVATION_PARAMS ap{};
    ap.ActivationType = AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK;
    ap.ProcessLoopbackParams.TargetProcessId = pid;
    ap.ProcessLoopbackParams.ProcessLoopbackMode = PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE;
    PROPVARIANT v{};
    v.vt = VT_BLOB;
    v.blob = {sizeof(ap), reinterpret_cast<BYTE*>(&ap)};
    auto done = Make<Activation>();
    ComPtr<IActivateAudioInterfaceAsyncOperation> op;
    check(ActivateAudioInterfaceAsync(VIRTUAL_AUDIO_DEVICE_PROCESS_LOOPBACK, __uuidof(IAudioClient), &v, done.Get(), &op));
    if (WaitForSingleObject(done->ready, 5000) != WAIT_OBJECT_0) throw E_FAIL;
    ComPtr<IUnknown> obj;
    HRESULT result;
    check(op->GetActivateResult(&result, &obj));
    check(result);
    ComPtr<IAudioClient> client;
    check(obj.As(&client));
    return client;
}
ComPtr<IAudioClient> microphone() {
    ComPtr<IMMDeviceEnumerator> devices;
    ComPtr<IMMDevice> device;
    ComPtr<IAudioClient> client;
    check(CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL, IID_PPV_ARGS(&devices)));
    check(devices->GetDefaultAudioEndpoint(eCapture, eCommunications, &device));
    check(device->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr, &client));
    return client;
}
struct Track {
    ComPtr<IAudioClient> client;
    ComPtr<IAudioCaptureClient> stream;
    std::deque<short> samples;
    void start(ComPtr<IAudioClient> audio, bool render) {
        client = audio;
        WAVEFORMATEX fmt{WAVE_FORMAT_PCM,2,48000,192000,4,16,0};
        DWORD flags = AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY;
        if (render) flags |= AUDCLNT_STREAMFLAGS_LOOPBACK;
        check(client->Initialize(AUDCLNT_SHAREMODE_SHARED, flags, 2000000, 0, &fmt, nullptr));
        check(client->GetService(IID_PPV_ARGS(&stream)));
        check(client->Start());
    }
    void drain() {
        if (!stream) return;
        UINT32 frames;
        DWORD flags;
        BYTE* data;
        while (true) {
            check(stream->GetNextPacketSize(&frames));
            if (!frames) return;
            check(stream->GetBuffer(&data, &frames, &flags, nullptr, nullptr));
            auto p = reinterpret_cast<short*>(data);
            for (UINT32 i=0; i<frames; ++i)
                samples.push_back((flags & AUDCLNT_BUFFERFLAGS_SILENT) ? 0 : short((int(p[i*2])+p[i*2+1])/2));
            check(stream->ReleaseBuffer(frames));
        }
    }
    short next() {
        if (samples.empty()) return 0;
        short value=samples.front();
        samples.pop_front();
        return value;
    }
};
int wmain(int argc, wchar_t** argv) {
    if (argc != 3) return 2;
    try {
        check(CoInitializeEx(nullptr, COINIT_MULTITHREADED));
        const bool fixture = !wcscmp(argv[1],L"--fixture");
        DWORD pid = fixture ? GetCurrentProcessId() : wcstoul(argv[1],nullptr,10);
        if (!pid) return 2;
        HANDLE target=OpenProcess(SYNCHRONIZE,FALSE,pid);
        if (!target) return 3;
        Track remote, mic;
        remote.start(loopback(pid), true);
        if (fixture) {
            if (!PlaySoundW(argv[2],nullptr,SND_FILENAME|SND_ASYNC|SND_NODEFAULT)) return 4;
        } else mic.start(microphone(),false);
        if (_setmode(_fileno(stdout),_O_BINARY)<0) return 5;
        auto start=GetTickCount64();
        ULONGLONG frames=0;
        for (;;) {
            DWORD avail=0;
            if (!PeekNamedPipe(GetStdHandle(STD_INPUT_HANDLE),nullptr,0,nullptr,&avail,nullptr) || avail ||
                WaitForSingleObject(target,0)!=WAIT_TIMEOUT) break;
            auto elapsed=GetTickCount64()-start;
            if (fixture && elapsed>7000) break;
            remote.drain();
            mic.drain();
            while(frames+480<=48*(elapsed>100?elapsed-100:0)) {
                std::array<short,960> block;
                for(int i=0;i<480;i++){
                    block[i*2]=mic.next();
                    block[i*2+1]=remote.next();
                }
                if(fwrite(block.data(),sizeof(block),1,stdout)!=1) return 6;
                frames+=480;
            }
            Sleep(5);
        }
        return 0;
    } catch(HRESULT hr) { fprintf(stderr,"Audio unavailable %08lx\n",hr); return 1; }
}
