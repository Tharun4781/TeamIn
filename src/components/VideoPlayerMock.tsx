import React, { useState, useRef } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize2, RotateCcw } from 'lucide-react';

interface VideoPlayerMockProps {
  url: string;
  thumbnail?: string;
  title?: string;
}

export const VideoPlayerMock: React.FC<VideoPlayerMockProps> = ({ url, thumbnail, title }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(24); // percentage
  const [durationStr] = useState('02:45');
  const [currentTimeStr, setCurrentTimeStr] = useState('00:39');
  const videoRef = useRef<HTMLVideoElement>(null);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play().catch(() => {});
      }
    }
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
    }
    setIsMuted(!isMuted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setProgress(val);
    const secs = Math.floor((val / 100) * 165);
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    setCurrentTimeStr(`0${mins}:${remSecs < 10 ? '0' : ''}${remSecs}`);
  };

  return (
    <div className="border-3 border-black bg-black text-white overflow-hidden shadow-[4px_4px_0px_0px_#000000] relative group">
      {/* Top Banner Tag */}
      <div className="bg-[#FFE600] text-black px-3 py-1 font-mono text-xs font-bold border-b-2 border-black flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse"></span>
          CONFIDENTIAL SPRINT DEMO VIDEO
        </span>
        <span className="font-mono text-[11px] bg-black text-white px-1.5 py-0.2">1080p HD</span>
      </div>

      {/* Video Content */}
      <div className="relative aspect-video bg-neutral-900 flex items-center justify-center overflow-hidden">
        <video
          ref={videoRef}
          src={url}
          poster={thumbnail}
          loop
          muted={isMuted}
          playsInline
          className="w-full h-full object-cover"
          onTimeUpdate={() => {
            if (videoRef.current) {
              const current = videoRef.current.currentTime;
              const total = videoRef.current.duration || 165;
              setProgress((current / total) * 100);
              const m = Math.floor(current / 60);
              const s = Math.floor(current % 60);
              setCurrentTimeStr(`0${m}:${s < 10 ? '0' : ''}${s}`);
            }
          }}
        />

        {/* Big Center Play Overlay Button */}
        {!isPlaying && (
          <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center p-4">
            <button
              onClick={togglePlay}
              className="w-16 h-16 bg-[#FFE600] text-black border-3 border-black shadow-[4px_4px_0px_0px_#000000] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition-all flex items-center justify-center"
            >
              <Play className="w-8 h-8 fill-black translate-x-0.5" />
            </button>
            {title && (
              <p className="mt-4 font-mono font-bold text-xs bg-black text-[#FFE600] px-3 py-1 border border-[#FFE600] max-w-md text-center">
                {title}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Neo-brutalist Media Controls */}
      <div className="bg-[#FAF7F2] text-black p-2.5 border-t-3 border-black">
        {/* Scrubber */}
        <div className="flex items-center gap-2 mb-2">
          <span className="font-mono text-xs font-bold">{currentTimeStr}</span>
          <div className="relative flex-1 flex items-center">
            <input
              type="range"
              min="0"
              max="100"
              value={progress}
              onChange={handleSeek}
              className="w-full h-2.5 bg-neutral-200 border-2 border-black accent-[#F97316] cursor-pointer"
            />
          </div>
          <span className="font-mono text-xs font-bold text-neutral-600">{durationStr}</span>
        </div>

        {/* Buttons Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={togglePlay}
              className="p-1.5 bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all"
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-black" /> : <Play className="w-4 h-4 fill-black" />}
            </button>

            <button
              onClick={() => {
                if (videoRef.current) videoRef.current.currentTime = 0;
                setProgress(0);
                setCurrentTimeStr('00:00');
              }}
              className="p-1.5 bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all"
              title="Replay from start"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              onClick={toggleMute}
              className="p-1.5 bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-red-600" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline font-mono text-[11px] font-bold bg-[#A3E635] px-2 py-0.5 border border-black">
              WebAssembly SIMD Test
            </span>
            <button
              onClick={() => {
                if (videoRef.current) {
                  if (videoRef.current.requestFullscreen) {
                    videoRef.current.requestFullscreen();
                  }
                }
              }}
              className="p-1.5 bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all"
              title="Fullscreen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
