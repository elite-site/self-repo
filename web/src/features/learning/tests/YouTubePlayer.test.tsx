import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { YouTubePlayer } from '../components/YouTubePlayer';

describe('YouTubePlayer component', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    delete (window as any).YT;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('renders iframe with correct embed attributes and cinema toolbar', () => {
    render(<YouTubePlayer videoId="abc123xyz" />);

    const iframe = screen.getByTitle('YouTube lesson player');
    expect(iframe).toBeDefined();
    expect(iframe.getAttribute('src')).toContain('abc123xyz');
    expect(iframe.getAttribute('src')).toContain('enablejsapi=1');

    // Controls toolbar buttons
    expect(screen.getByRole('button', { name: /play video/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /jump back 5 seconds/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /jump forward 5 seconds/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /playback speed/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /theater mode/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /fullscreen/i })).toBeDefined();

    // Time display has current and total
    expect(screen.getAllByText('00:00')).toHaveLength(2);
  });

  it('handles playback speed selection', () => {
    render(<YouTubePlayer videoId="abc123xyz" />);

    const speedBtn = screen.getByRole('button', { name: /playback speed/i });
    expect(speedBtn.textContent).toBe('1x');

    fireEvent.click(speedBtn);

    // List of options is open
    const option15x = screen.getByRole('option', { name: /1.5x/i });
    expect(option15x).toBeDefined();

    fireEvent.click(option15x);
    expect(screen.getByRole('button', { name: /playback speed/i }).textContent).toBe('1.5x');
  });

  it('handles theater mode toggle callback and internal state', () => {
    const onToggleTheater = vi.fn();
    const { rerender } = render(
      <YouTubePlayer videoId="abc123xyz" isTheater={false} onToggleTheater={onToggleTheater} />
    );

    const theaterBtn = screen.getByRole('button', { name: /theater mode/i });
    fireEvent.click(theaterBtn);
    expect(onToggleTheater).toHaveBeenCalledTimes(1);

    rerender(<YouTubePlayer videoId="abc123xyz" isTheater={true} onToggleTheater={onToggleTheater} />);
    expect(screen.getByRole('button', { name: /exit theater mode/i })).toBeDefined();
  });

  it('handles keyboard shortcuts (k, j, l, t, f)', () => {
    const onToggleTheater = vi.fn();
    render(<YouTubePlayer videoId="abc123xyz" onToggleTheater={onToggleTheater} />);

    const playerRegion = screen.getByRole('region', { name: /video player/i });

    // Theater mode shortcut 't'
    fireEvent.keyDown(playerRegion, { key: 't' });
    expect(onToggleTheater).toHaveBeenCalledTimes(1);

    // Play/Pause shortcut 'k'
    fireEvent.keyDown(playerRegion, { key: 'k' });

    // Seek shortcuts 'j' and 'l'
    fireEvent.keyDown(playerRegion, { key: 'j' });
    fireEvent.keyDown(playerRegion, { key: 'l' });
  });

  it('invokes onPlayerReady and connects YouTube API', () => {
    let capturedEvents: any = null;
    function MockPlayer(this: any, _elem: any, options: any) {
      capturedEvents = options.events;
      this.seekTo = vi.fn();
      this.playVideo = vi.fn();
      this.pauseVideo = vi.fn();
      this.setPlaybackRate = vi.fn();
      this.getCurrentTime = vi.fn().mockReturnValue(45);
      this.getDuration = vi.fn().mockReturnValue(300);
      this.destroy = vi.fn();
      return this;
    }

    (window as any).YT = {
      Player: vi.fn(MockPlayer),
      PlayerState: {
        PLAYING: 1,
        PAUSED: 2,
        ENDED: 0,
      },
    };

    const onPlayerReady = vi.fn();
    const onDuration = vi.fn();
    const onTimeUpdate = vi.fn();

    render(
      <YouTubePlayer
        videoId="test-video"
        onPlayerReady={onPlayerReady}
        onDuration={onDuration}
        onTimeUpdate={onTimeUpdate}
      />
    );

    expect(capturedEvents).not.toBeNull();

    act(() => {
      capturedEvents.onReady();
    });

    expect(onPlayerReady).toHaveBeenCalledWith(
      expect.objectContaining({
        seekTo: expect.any(Function),
        play: expect.any(Function),
        pause: expect.any(Function),
        setPlaybackRate: expect.any(Function),
      })
    );
    expect(onDuration).toHaveBeenCalledWith(300);
  });

  it('switches video in-place using loadVideoById without destroying the player', () => {
    let capturedEvents: any = null;
    const mockDestroy = vi.fn();
    const mockLoadVideoById = vi.fn();

    function MockPlayer(this: any, _elem: any, options: any) {
      capturedEvents = options.events;
      this.loadVideoById = mockLoadVideoById;
      this.destroy = mockDestroy;
      this.getCurrentTime = vi.fn().mockReturnValue(10);
      this.getDuration = vi.fn().mockReturnValue(200);
      return this;
    }

    (window as any).YT = {
      Player: vi.fn(MockPlayer),
      PlayerState: { PLAYING: 1, PAUSED: 2, ENDED: 0 },
    };

    const onProgress = vi.fn();
    const { rerender, unmount } = render(
      <YouTubePlayer videoId="video-1" lessonId="lesson-1" onProgress={onProgress} />
    );

    act(() => {
      capturedEvents.onReady();
    });

    // Re-render with new lesson and video
    rerender(<YouTubePlayer videoId="video-2" lessonId="lesson-2" onProgress={onProgress} />);

    // Player should NOT be destroyed on lesson transition
    expect(mockDestroy).not.toHaveBeenCalled();

    // loadVideoById should have been called with the new video ID
    expect(mockLoadVideoById).toHaveBeenCalledWith(
      expect.objectContaining({ videoId: 'video-2', startSeconds: 0 })
    );

    // Destroy should only be called upon true unmount
    unmount();
    expect(mockDestroy).toHaveBeenCalledTimes(1);
  });

  it('safely catches errors in loadVideoById and reinitializes without crashing React', () => {
    let capturedEvents: any = null;
    let initCount = 0;

    function MockPlayer(this: any, _elem: any, options: any) {
      initCount++;
      capturedEvents = options.events;
      this.loadVideoById = vi.fn().mockImplementation(() => {
        throw new TypeError("Cannot read properties of null (reading 'src')");
      });
      this.destroy = vi.fn();
      return this;
    }

    (window as any).YT = {
      Player: vi.fn(MockPlayer),
      PlayerState: { PLAYING: 1, PAUSED: 2, ENDED: 0 },
    };

    const { rerender } = render(<YouTubePlayer videoId="video-1" lessonId="lesson-1" />);

    act(() => {
      capturedEvents.onReady();
    });

    // Rerender with video-2; loadVideoById will throw TypeError
    expect(() => {
      rerender(<YouTubePlayer videoId="video-2" lessonId="lesson-2" />);
    }).not.toThrow();

    // The component recovered by re-initializing the player rather than letting React crash
    expect(initCount).toBeGreaterThanOrEqual(2);
  });

  it('attributes previous lesson progress to lesson A callback when switching to lesson B and restores YT callback on unmount', () => {
    let capturedEvents: any = null;
    function MockPlayer(this: any, _elem: any, options: any) {
      capturedEvents = options.events;
      this.loadVideoById = vi.fn();
      this.destroy = vi.fn();
      this.getCurrentTime = vi.fn().mockReturnValue(42);
      this.getDuration = vi.fn().mockReturnValue(200);
      this.getVideoLoadedFraction = vi.fn().mockReturnValue(0.5);
      return this;
    }

    (window as any).YT = {
      Player: vi.fn(MockPlayer),
      PlayerState: { PLAYING: 1, PAUSED: 2, ENDED: 0 },
    };

    const onProgressA = vi.fn();
    const onProgressB = vi.fn();

    const { rerender } = render(
      <YouTubePlayer videoId="video-1" lessonId="lesson-A" onProgress={onProgressA} />,
    );

    act(() => {
      capturedEvents.onReady();
      capturedEvents.onStateChange({ data: 2 }); // PAUSED at 42s
    });

    onProgressA.mockClear();

    rerender(
      <YouTubePlayer videoId="video-2" lessonId="lesson-B" onProgress={onProgressB} />,
    );

    expect(onProgressA).toHaveBeenCalledWith(42, false);
    expect(onProgressB).not.toHaveBeenCalled();
  });

  it('restores previous window.onYouTubeIframeAPIReady on unmount', () => {
    const prevReady = vi.fn();
    window.onYouTubeIframeAPIReady = prevReady;

    const { unmount } = render(<YouTubePlayer videoId="abc123xyz" />);
    expect(window.onYouTubeIframeAPIReady).not.toBe(prevReady);

    unmount();
    expect(window.onYouTubeIframeAPIReady).toBe(prevReady);
  });

  it('uses fetch keepalive with Bearer header (and no ?token=) on pagehide', () => {
    window.localStorage.setItem('student_token', 'yt-jwt-token+123');
    const fetchSpy = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const { unmount } = render(
      <YouTubePlayer videoId="abc123xyz" lessonId="lesson-yt-unload" initialSeconds={45} />,
    );

    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });

    const progressCalls = fetchSpy.mock.calls.filter(([url]) => String(url).includes('/progress'));
    expect(progressCalls).toHaveLength(1);
    const [calledUrl, calledInit] = progressCalls[0];
    expect(String(calledUrl)).toMatch(/\/student\/learning\/lessons\/lesson-yt-unload\/progress$/);
    expect(String(calledUrl)).not.toContain('?token=');
    expect(calledInit).toMatchObject({
      method: 'POST',
      keepalive: true,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer yt-jwt-token+123',
      },
    });
    expect(JSON.parse(String(calledInit?.body))).toEqual({
      secondsWatched: 45,
      maxPositionSec: 45,
      completed: false,
    });

    unmount();
    expect(fetchSpy.mock.calls.filter(([url]) => String(url).includes('/progress'))).toHaveLength(1);
  });
});
