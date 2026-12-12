$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
function Test-WindowText([bool]$Canvas) {
    $form = New-Object System.Windows.Forms.Form
    $form.Text = 'Alongra sensor check'
    $form.ClientSize = [Drawing.Size]::new(560,160)
    $form.TopMost = $true
    if ($Canvas) {
        $form.Add_Paint({
            param($sender, $eventArgs)
            $font = [Drawing.Font]::new('Segoe UI',32)
            $eventArgs.Graphics.DrawString('Mountain River', $font, [Drawing.Brushes]::Black, 12, 36)
            $font.Dispose()
        })
        $expected = 'Mountain'
    } else {
        $label = New-Object System.Windows.Forms.Label
        $label.Text = 'Pineapple orchard'
        $label.AutoSize = $true
        $form.Controls.Add($label)
        $password = New-Object System.Windows.Forms.TextBox
        $password.UseSystemPasswordChar = $true
        $password.Text = 'HiddenCanary'
        $password.Top = 40
        $form.Controls.Add($password)
        $expected = 'Pineapple'
    }
    try {
        $form.Show()
        $form.Activate()
        [Windows.Forms.Application]::DoEvents()
        $proc = Start-Process node -ArgumentList @('dist/worker/check.js',$PID,$expected,$form.Handle.ToInt64()) -NoNewWindow -PassThru
        $null = $proc.Handle
        while (!$proc.HasExited) {
            [Windows.Forms.Application]::DoEvents()
            Start-Sleep -Milliseconds 15
        }
        if ($proc.ExitCode -ne 0) { throw "Window test failed ($expected)" }
    } finally { $form.Dispose() }
}
Test-WindowText $false
Test-WindowText $true
