import moderngl as gl
ctx=gl.create_standalone_context()
import skia as s
import time
gc=s.GrDirectContext.MakeGL()
print(gc)
surf=s.Surface.MakeRenderTarget(gc,s.Budgeted.kNo,s.ImageInfo.MakeN32Premul(1920,1080))
print(surf)
