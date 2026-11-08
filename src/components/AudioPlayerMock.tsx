import React, { useState, useEffect } from 'react';
import { Play, Pause, Mic, Download } from 'lucide-react';

interface AudioPlayerMockProps {
  duration?: string;
  name?: string;
  isTeacher?: boolean;
}

export const AudioPlayerMock: React.FC<AudioPlayerMockProps> = ({ 
  duration = '0:42', 
  name = 'Instructor_Voice_Note.wav',
  isTeacher = false 
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playProgress, setPlayProgress] = useState(0);

  useEffect(() => {
    let interval: any = null;
    if (isPlaying) {
      interval = setInterval(() => {
        setPlayProgress((prev) => {
          if (prev >= 100) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 4;
        });
      }, 300);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  // 24 simulated waveform bars
  const waveHeights = [20, 45, 75, 30, 90, 60, 40, 85, 95, 35, 60, 80, 50, 70, 90, 45, 30, 85, 65, 40, 90, 55, 30, 20];

  return (
    <div className={`p-2.5 border-2 border-black shadow-[3px_3px_0px_0px_#000000] my-2 ${
      isTeacher ? 'bg-[#F5EEFB]' : 'bg-white'
    }`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-black">
          <Mic className={`w-3.5 h-3.5 ${isTeacher ? 'text-purple-700' : 'text-neutral-700'}`} />
          <span>{name}</span>
        </div>
        <span className="font-mono text-xs font-bold px-1.5 py-0.5 bg-black text-[#FFE600] border border-black">
          {duration}
        </span>
      </div>

      <div className="flex items-center gap-3">
        {/* Play/Pause Button */}
        <button
          onClick={togglePlay}
          className={`w-9 h-9 flex items-center justify-center border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all ${
            isTeacher ? 'bg-[#C084FC]' : 'bg-[#FFE600]'
          }`}
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-black" /> : <Play className="w-4 h-4 fill-black ml-0.5" />}
        </button>

        {/* Animated Sound Waveform */}
        <div className="flex-1 flex items-center gap-1 h-8 bg-neutral-100 border border-black px-2 overflow-hidden">
          {waveHeights.map((h, idx) => {
            const barProgress = (idx / waveHeights.length) * 100;
            const isBarActive = isPlaying && barProgress <= playProgress;
            return (
              <div
                key={idx}
                style={{ height: `${h}%` }}
                className={`flex-1 transition-all duration-150 ${
                  isBarActive
                    ? isTeacher ? 'bg-purple-600' : 'bg-black'
                    : 'bg-neutral-300'
                } ${isPlaying ? 'scale-y-110' : ''}`}
              />
            );
          })}
        </div>

        {/* Action */}
        <button
          onClick={() => alert(`Downloading voice note snippet: ${name}`)}
          className="p-1.5 bg-white border border-black hover:bg-neutral-100 transition-all text-neutral-700"
          title="Download audio recording"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
