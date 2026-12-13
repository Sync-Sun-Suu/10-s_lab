from scipy.io.wavfile import read,write
import numpy as np
from scipy import signal
R=48000
T=22
t=np.arange(T*R)/R
rng=np.random.default_rng(10718)
def noise(a,b):
 y=signal.sosfilt(signal.butter(3,[a,b],btype='bandpass',fs=R,output='sos'),rng.normal(size=t.size+R))[R:]
 return y/y.std()
def env(c,w):
 return np.exp(-((t-c)/w)**2)
def ramp(a,b):
 z=np.clip((t-a)/(b-a),0,1)
 return z*z*(3-2*z)
_,o=read('ocean.wav')
o=np.pad(o/32768.,((R*5,R),(0,0)))
depth=ramp(4.7,7.4)*ramp(18.4,16.8)
low=noise(38,105)
ch=[]
for j in [0,1]:
 road=(.023*low+.016*noise(40,145)+.009*noise(180,540)+.005*noise(680,1300))*(1-.78*depth)*(.89+.1*np.cos(t*4))
 rain=(.006*noise(1000,4800)+.007*noise(540,2000))*(.7+.1*np.cos(t*3)+.27*env(4,1.4))*ramp(7,4.8)
 for i in range(470):
  a=int(R*rng.uniform(0,6.5)); l=int(rng.uniform(.012,.065)*R)
  sig=signal.lfilter([.28,.45,.28],[1],rng.normal(size=l))
  rain[a:a+l]+=sig*np.exp(-4*t[:l]/t[l])*.038*rng.random()**2
 wipe=(env(17.52+j*.24,.33)+.68*env(19.08-j*.19,.23))*(.021*noise(160,610)+.009*noise(700,5500))
 ch.append((road+rain+wipe+1.04*depth*o[:,j]+env(6,.82)*.027*noise(50,210)+.009*env(20,1.4)*noise(340,1350))*ramp(0,.5)*ramp(22,20.5))
v=np.stack(ch,axis=-1)
v*=.78/np.abs(v).max()
print(np.std(v),np.max(abs(v)))
write('ambience.wav',R,np.int16(v*32766))
