import numpy as np
from scipy import signal
from scipy.io.wavfile import write
R=48000
T=16
n=R*T
t=np.arange(n)/R
rng=np.random.default_rng(10718)
def noise(f1,f2):
    z=signal.sosfilt(signal.butter(3,[f1,f2],fs=R,btype='bandpass',output='sos'),rng.normal(size=n+R))[R:]
    return z/z.std()
def env(c,w):
    return np.exp(-((t-c)/w)**2)
deep=noise(35,110)
swirl=noise(150,420)
gust=noise(44,180)*env(7.39,.42)
wash=.45+env(1.0,1.45)*.31+env(4,.8)*.22+env(7.1,1.55)*.43+env(10.2,1.75)*.42+env(14,1.3)*.16
audio=[]
for side in [1,-1]:
    lfo=np.interp(t,np.arange(0,T,.5),rng.uniform(.45,1,2*T))
    water=(.045*(deep+.49*noise(48,112))+.017*(swirl+.37*noise(180,600))+.005*noise(720,1680))*wash
    water+=gust*.044+noise(450,1260)*(.014*env(7.72,.65)+.006*env(2.52,1))+.006*noise(840,2140)*lfo
    audio.append(water)
audio=np.array(audio)
# Short underwater bubble transients and their diffuse reflections
for i in range(460):
    if i<295:
        start=7.21+rng.exponential(.89);freq=np.exp(rng.uniform(np.log(480),np.log(4700)))
        amp=.005+rng.random()**3*.03
    else:
        start=rng.choice([.61,2.18,4.75,10.7,13.26])+rng.exponential(.55)
        freq=np.exp(rng.uniform(np.log(290),np.log(2200)))
        amp=.004+rng.random()**3*.026
    pos=rng.uniform(-.83,.83)
    if start>T-.23:continue
    duration=.006+.008*rng.random()+2/freq
    u=t[:int(R*duration*5)]
    wave=np.sin(2*np.pi*freq*(u+.12*u*u/duration))*np.exp(-u/duration)*(1-np.exp(-u/.0012))*amp
    for j in [0,1]:
        a=int(start*R+j*pos*26)
        audio[j,a:a+len(u)]+=wave*np.sqrt(1+(2*j-1)*pos)
for j in [0,1]:
    u=t[:int(R*1.68)]
    ir=rng.normal(size=len(u))*np.exp(-u/.36)*(1-np.exp(-u/.023))
    ir/=np.linalg.norm(ir)
    audio[j]+=.3*signal.fftconvolve(audio[j],ir)[:n]
audio*=np.minimum(1,t/.52)*np.minimum(1,(16-t)/1.24)**1.5
audio*=.655/np.abs(audio).max()
write('ocean.wav',R,np.int16(audio.T*32766))
