use windows::Win32::{Media::Audio::*, System::Com::*};
use windows::core::Result;

// Check session state only. Never open a capture stream or inspect audio samples.
pub fn capturing() -> Result<bool> {
    unsafe {
        let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
        let inputs = devices.EnumAudioEndpoints(eCapture, DEVICE_STATE_ACTIVE)?;
        for i in 0..inputs.GetCount()? {
            let manager: IAudioSessionManager2 = inputs.Item(i)?.Activate(CLSCTX_ALL, None)?;
            let sessions = manager.GetSessionEnumerator()?;
            for j in 0..sessions.GetCount()? {
                if sessions.GetSession(j)?.GetState()? == AudioSessionStateActive {
                    return Ok(true);
                }
            }
        }
        Ok(false)
    }
}
