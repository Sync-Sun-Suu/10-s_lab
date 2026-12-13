from PIL import Image, ImageFont,ImageDraw
w,h=900,1500
im=Image.new("L",(w*3,3*h))
d=ImageDraw.Draw(im)
def line(s,fn,size,kern,y):
 f=ImageFont.truetype("/usr/share/fonts/truetype/artifacts/"+fn+".ttf",size*3)
 if kern==0:d.text((w*1.5,y*3),s,font=f,anchor="mm",fill=255);return
 x=(w*3-sum(f.getlength(c) for c in s)-3*kern*(len(s)-1))/2
 for c in s:
  d.text((x,y*3),c,font=f,anchor="lm",fill=255);x+=f.getlength(c)+3*kern
line("You move me, too.","cormorant-garamond/CormorantGaramond_400Regular_Italic",82,0,1174)
line("FOR SUMIE    /    FROM 10","jost/Jost_400Regular",18,5,1288)
open("title","wb").write(im.resize((w,h),Image.Resampling.LANCZOS).tobytes())
