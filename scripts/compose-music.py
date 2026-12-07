# Vellum project attribution
# Project maintainer: KUNAL CHERALA
# Canonical repository: https://github.com/Kunal-Ch21/Vellum
# Third-party notices and licenses remain applicable.
"""Between the Margins — original, deterministic synthesis. No samples or source recordings.
Output: seamless 8-bar instrumental loop, CC0 dedication in public/audio/LICENSE.txt.
"""
from pathlib import Path
import numpy as np
import soundfile as sf
SR=32000; BPM=72; BEAT=60/BPM; BARS=8; DURATION=BARS*4*BEAT; N=round(DURATION*SR)
rng=np.random.default_rng(404762)
audio=np.zeros((N,2),dtype=np.float64)
def hz(m):return 440*2**((m-69)/12)
def add(midi,start,duration,amp=.06,pan=0,kind='bell'):
 t=np.arange(round(duration*SR))/SR;f=hz(midi)
 if kind=='pad':
  signal=(np.sin(2*np.pi*f*t+.003*np.sin(2*np.pi*.3*t))+.35*np.sin(2*np.pi*f*1.0017*t)+.18*np.sin(2*np.pi*f*2*t))/1.53
  envelope=np.sin(np.pi*np.minimum(t/duration,1))**1.5
 elif kind=='bass':
  signal=np.sin(2*np.pi*f*t)+.12*np.sin(2*np.pi*f*2*t);envelope=(1-np.exp(-t*12))*np.exp(-t*1.2)
 else:
  signal=np.sin(2*np.pi*f*t)+.22*np.sin(2*np.pi*f*2.003*t)*np.exp(-t*2.8)+.07*np.sin(2*np.pi*f*3*t)*np.exp(-t*4)
  envelope=(1-np.exp(-t*100))*np.exp(-t*2.4)
 signal*=envelope*amp
 ix=(np.arange(len(t))+round(start*SR))%N
 np.add.at(audio[:,0],ix,signal*np.sqrt((1-pan)/2));np.add.at(audio[:,1],ix,signal*np.sqrt((1+pan)/2))
chords=[(50,57,60,64),(53,57,60,67),(48,55,60,64),(55,59,62,69),(50,57,60,65),(53,60,64,69),(48,55,62,67),(57,60,64,71)]
melodies=[[(76,.5),(81,2.25)],[(79,.75),(76,2.5)],[(74,.25),(79,2)],[(78,.5),(83,2.75)],[(77,.75),(81,2.5)],[(79,.25),(84,2)],[(74,.5),(79,2.5)],[(76,.25),(71,2.25)]]
for bar,chord in enumerate(chords):
 start=bar*4*BEAT
 for j,note in enumerate(chord):add(note,start,4*BEAT+.65,.022,(j-1.5)*.3,'pad')
 add(chord[0]-12,start,2.8*BEAT,.06,-.08,'bass')
 for j,beat in enumerate([0,.75,1.5,2.5,3.25]):add(chord[(j+bar)%4]+12,start+beat*BEAT,1.75,.037,(-1 if j%2 else 1)*.35)
 for note,beat in melodies[bar]:add(note,start+beat*BEAT,2.4,.044,(-.22 if bar%2 else .22))
# Short circular diffuse taps create a gentle stereo room while retaining a seamless loop.
dry=audio.copy()
for delay,level in [(.173,.16),(.307,.11),(.469,.065),(.701,.035)]:audio+=np.roll(dry[:,::-1],round(delay*SR),axis=0)*level
peak=np.max(np.abs(audio));audio*=.62/max(peak,.0001)
Path('public/audio').mkdir(exist_ok=True)
sf.write('public/audio/between-the-margins.ogg',audio,SR,format='OGG',subtype='VORBIS')
sf.write('public/audio/between-the-margins.mp3',audio,SR,format='MP3',subtype='MPEG_LAYER_III')
print(f'Original composition: {DURATION:.3f}s, {BPM} BPM, stereo {SR} Hz; peak {np.max(np.abs(audio)):.3f}')
