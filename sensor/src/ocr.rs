use std::{thread, time::Duration};
use windows::{
    Graphics::{
        Capture::*,
        DirectX::{Direct3D11::IDirect3DDevice, DirectXPixelFormat},
        Imaging::SoftwareBitmap,
    },
    Media::Ocr::OcrEngine,
    Win32::{
        Foundation::{HMODULE, HWND},
        Graphics::{Direct3D::D3D_DRIVER_TYPE_HARDWARE, Direct3D11::*, Dxgi::IDXGIDevice},
        System::WinRT::{
            Direct3D11::CreateDirect3D11DeviceFromDXGIDevice,
            Graphics::Capture::IGraphicsCaptureItemInterop,
        },
    },
    core::{Interface, Result, factory},
};

// A single window surface, never the desktop. No encoded image or file.
pub fn read(hwnd: HWND) -> Result<String> {
    let engine = OcrEngine::TryCreateFromUserProfileLanguages()?;
    let interop = factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>()?;
    let item: GraphicsCaptureItem = unsafe { interop.CreateForWindow(hwnd)? };
    let mut device = None;
    unsafe {
        D3D11CreateDevice(
            None,
            D3D_DRIVER_TYPE_HARDWARE,
            HMODULE::default(),
            D3D11_CREATE_DEVICE_BGRA_SUPPORT,
            None,
            D3D11_SDK_VERSION,
            Some(&mut device),
            None,
            None,
        )?;
    }
    let dxgi: IDXGIDevice = device.unwrap().cast()?;
    let device: IDirect3DDevice = unsafe { CreateDirect3D11DeviceFromDXGIDevice(&dxgi)?.cast()? };
    let pool = Direct3D11CaptureFramePool::CreateFreeThreaded(
        &device,
        DirectXPixelFormat::B8G8R8A8UIntNormalized,
        1,
        item.Size()?,
    )?;
    let session = pool.CreateCaptureSession(&item)?;
    session.StartCapture()?;
    let result = (|| {
        for _ in 0..50 {
            thread::sleep(Duration::from_millis(20));
            if let Ok(frame) = pool.TryGetNextFrame() {
                let bitmap =
                    SoftwareBitmap::CreateCopyFromSurfaceAsync(&frame.Surface()?)?.join()?;
                frame.Close()?;
                session.Close()?;
                let recognized = engine.RecognizeAsync(&bitmap)?.join()?;
                bitmap.Close()?;
                return Ok(recognized.Text()?.to_string_lossy());
            }
        }
        Ok(String::new())
    })();
    let _ = session.Close();
    let _ = pool.Close();
    result
}
