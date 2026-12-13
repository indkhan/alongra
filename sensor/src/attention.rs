use windows::Win32::{Media::Audio::*, System::Com::*};
use windows::core::{Interface, Result};

// Check session state only. Never open a capture stream or inspect audio samples.
pub fn active(flow: EDataFlow) -> Result<Vec<u32>> {
    unsafe {
        let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
        let mut pids = Vec::new();
        let inputs = devices.EnumAudioEndpoints(flow, DEVICE_STATE_ACTIVE)?;
        for i in 0..inputs.GetCount()? {
            let manager: IAudioSessionManager2 = inputs.Item(i)?.Activate(CLSCTX_ALL, None)?;
            let sessions = manager.GetSessionEnumerator()?;
            for j in 0..sessions.GetCount()? {
                if sessions.GetSession(j)?.GetState()? == AudioSessionStateActive {
                    let control: IAudioSessionControl2 = sessions.GetSession(j)?.cast()?;
                    pids.push(control.GetProcessId()?);
                }
            }
        }
        Ok(pids)
    }
}
