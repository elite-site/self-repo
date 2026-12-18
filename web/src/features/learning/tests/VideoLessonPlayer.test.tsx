import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { VideoLessonPlayer } from '../components/VideoLessonPlayer';
import { learningApi } from '../api';

vi.mock('../api', () => ({
  learningApi: {
    getPlayback: vi.fn(),
    heartbeatPlayback: vi.fn(),
    releasePlayback: vi.fn().mockResolvedValue({ released: true }),
  },
}));

beforeAll(() => {
  window.HTMLMediaElement.prototype.play = vi.fn().mockImplementation(function (this: HTMLMediaElement) {
    Object.defineProperty(this, 'paused', { value: false, configurable: true, writable: true });
    this.dispatchEvent(new Event('play'));
    this.dispatchEvent(new Event('playing'));
    return Promise.resolve();
  });

  window.HTMLMediaElement.prototype.pause = vi.fn().mockImplementation(function (this: HTMLMediaElement) {
    Object.defineProperty(this, 'paused', { value: true, configurable: true, writable: true });
    this.dispatchEvent(new Event('pause'));
  });

  window.HTMLMediaElement.prototype.load = vi.fn();
});

describe('VideoLessonPlayer component', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
  });

  it('renders PREPARING state with elapsed timer and transitions to slow-sync escape hatch after 15s', async () => {
    vi.useFakeTimers();
    vi.mocked(learningApi.getPlayback).mockResolvedValue({
      status: 'PREPARING',
      retryAfterSec: 30,
    });

    const onNextLesson = vi.fn();
    render(<VideoLessonPlayer lessonId="lesson-vid-prep" onNextLesson={onNextLesson} />);

    // Flush initial getPlayback promise
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText(/Preparing lecture stream from vault…/i)).toBeInTheDocument();
    expect(screen.getByText(/Elapsed 00:00/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();

    // Advance 15 seconds
    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(screen.getByText(/Still syncing large video to edge cache…/i)).toBeInTheDocument();
    expect(screen.getByText(/Elapsed 00:15/i)).toBeInTheDocument();
    const retryBtn = screen.getByRole('button', { name: /^retry$/i });
    const nextBtn = screen.getByRole('button', { name: /next lesson/i });
    expect(retryBtn).toBeInTheDocument();
    expect(nextBtn).toBeInTheDocument();

    fireEvent.click(nextBtn);
    expect(onNextLesson).toHaveBeenCalledTimes(1);
  });

  it('transitions to READY when URL is returned and renders <video>', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/test-stream.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-test-1',
    });

    render(<VideoLessonPlayer lessonId="lesson-vid-ready" durationSec={120} />);

    const video = (await screen.findByLabelText(/Lesson video content/i)) as HTMLVideoElement;
    expect(video).toBeInTheDocument();
    expect(video.getAttribute('src')).toBe('https://r2.example.com/test-stream.mp4');

    // Controls toolbar buttons are present
    expect(screen.getByRole('button', { name: /play video/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /jump back 5 seconds/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /jump forward 5 seconds/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /mute video/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /playback speed/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /fullscreen/i })).toBeInTheDocument();
  });

  it('resumes from initialSeconds (not maxPositionSec) and resets to 0 when completed or >= 95%', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValue({
      status: 'READY',
      url: 'https://r2.example.com/resume-test.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-resume',
    });

    const { rerender } = render(
      <VideoLessonPlayer
        lessonId="lesson-vid-resume"
        initialSeconds={25}
        maxPositionSec={55}
        durationSec={180}
      />,
    );

    const video = (await screen.findByLabelText(/Lesson video content/i)) as HTMLVideoElement;
    Object.defineProperty(video, 'duration', { value: 180, configurable: true, writable: true });

    act(() => {
      fireEvent.loadedMetadata(video);
    });

    expect(video.currentTime).toBe(25);

    // Completed lesson resets to 0 on re-open
    rerender(
      <VideoLessonPlayer
        lessonId="lesson-vid-completed"
        initialSeconds={175}
        initialCompleted={true}
        maxPositionSec={180}
        durationSec={180}
      />,
    );

    const video2 = (await screen.findByLabelText(/Lesson video content/i)) as HTMLVideoElement;
    Object.defineProperty(video2, 'duration', { value: 180, configurable: true, writable: true });
    act(() => {
      fireEvent.loadedMetadata(video2);
    });
    expect(video2.currentTime).toBe(0);

    // Near-end (>= 95%) resets to 0 even if initialCompleted is false
    rerender(
      <VideoLessonPlayer
        lessonId="lesson-vid-nearend"
        initialSeconds={96}
        initialCompleted={false}
        maxPositionSec={100}
        durationSec={100}
      />,
    );
    const video3 = (await screen.findByLabelText(/Lesson video content/i)) as HTMLVideoElement;
    Object.defineProperty(video3, 'duration', { value: 100, configurable: true, writable: true });
    act(() => {
      fireEvent.loadedMetadata(video3);
    });
    expect(video3.currentTime).toBe(0);
  });

  it('does NOT reset currentTime or isEnded mid-playback when progress props update', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/no-reset.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-no-reset',
    });

    const { rerender } = render(
      <VideoLessonPlayer
        lessonId="lesson-no-reset"
        initialSeconds={10}
        maxPositionSec={10}
        durationSec={200}
      />,
    );

    const video = (await screen.findByLabelText(/Lesson video content/i)) as HTMLVideoElement;
    Object.defineProperty(video, 'duration', { value: 200, configurable: true, writable: true });

    act(() => {
      fireEvent.loadedMetadata(video);
      video.currentTime = 42;
      fireEvent.timeUpdate(video);
    });

    expect(video.currentTime).toBe(42);

    // Simulate 10s progressMutation cache update changing initialSeconds & maxPositionSec
    rerender(
      <VideoLessonPlayer
        lessonId="lesson-no-reset"
        initialSeconds={40}
        maxPositionSec={42}
        durationSec={200}
      />,
    );

    expect(video.currentTime).toBe(42);
    expect(screen.getByRole('slider', { name: /seek video/i })).toHaveValue('42');
  });

  it('does NOT mark completed from a single forward scrub to 90%+', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/scrub-guard.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-scrub',
    });

    const onProgress = vi.fn();
    render(
      <VideoLessonPlayer
        lessonId="lesson-scrub-guard"
        initialSeconds={0}
        durationSec={100}
        onProgress={onProgress}
      />,
    );

    const video = (await screen.findByLabelText(/Lesson video content/i)) as HTMLVideoElement;
    Object.defineProperty(video, 'duration', { value: 100, configurable: true, writable: true });
    act(() => {
      fireEvent.loadedMetadata(video);
    });

    // Single forward jump to 95s (95%)
    act(() => {
      video.currentTime = 95;
      fireEvent.timeUpdate(video);
      fireEvent.pause(video);
    });

    expect(onProgress).toHaveBeenCalledWith(
      expect.objectContaining({
        secondsWatched: 0,
        maxPositionSec: 95,
        completed: false,
      }),
    );
  });

  it('drag-on-release scrub bar updates video.currentTime only on pointerUp', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/drag-scrub.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-drag',
    });

    render(<VideoLessonPlayer lessonId="lesson-drag" durationSec={100} />);

    const video = (await screen.findByLabelText(/Lesson video content/i)) as HTMLVideoElement;
    Object.defineProperty(video, 'duration', { value: 100, configurable: true, writable: true });
    act(() => {
      fireEvent.loadedMetadata(video);
    });

    const slider = screen.getByRole('slider', { name: /seek video/i });

    fireEvent.pointerDown(slider, { pointerId: 1 });
    fireEvent.change(slider, { target: { value: '20' } });
    fireEvent.change(slider, { target: { value: '45' } });
    fireEvent.change(slider, { target: { value: '70' } });

    // During drag, video element has not been seeked yet
    expect(video.currentTime).toBe(0);
    expect(slider).toHaveValue('70');

    // On pointer release, video seeks once to 70
    fireEvent.pointerUp(slider, { pointerId: 1 });
    expect(video.currentTime).toBe(70);
  });

  it('playback speed controls (changes playbackRate)', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/speed-test.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-speed',
    });

    render(<VideoLessonPlayer lessonId="lesson-vid-speed" durationSec={100} />);

    const video = (await screen.findByLabelText(/Lesson video content/i)) as HTMLVideoElement;
    const speedBtn = screen.getByRole('button', { name: /playback speed/i });
    expect(speedBtn.textContent).toBe('1x');

    fireEvent.click(speedBtn);

    const option15x = screen.getByRole('option', { name: /1.5x/i });
    expect(option15x).toBeInTheDocument();

    fireEvent.click(option15x);

    expect(video.playbackRate).toBe(1.5);
    expect(screen.getByRole('button', { name: /playback speed/i }).textContent).toBe('1.5x');
  });

  it('URL swap preserves currentTime, playbackRate, and playing state across canPlay', async () => {
    vi.useFakeTimers();
    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/v1.mp4',
      expiresAt: new Date(Date.now() + 65_000).toISOString(),
      leaseId: 'lease-v1',
    });
    vi.mocked(learningApi.heartbeatPlayback).mockResolvedValueOnce({
      url: 'https://r2.example.com/v2-renewed.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    });

    render(<VideoLessonPlayer lessonId="lesson-swap" durationSec={200} />);

    await act(async () => {
      await Promise.resolve();
    });

    const video = screen.getByLabelText(/Lesson video content/i) as HTMLVideoElement;
    Object.defineProperty(video, 'duration', { value: 200, configurable: true, writable: true });

    act(() => {
      fireEvent.loadedMetadata(video);
      video.currentTime = 85;
      video.playbackRate = 1.5;
      video.play();
    });

    expect(video.currentTime).toBe(85);
    expect(video.playbackRate).toBe(1.5);
    expect(!video.paused).toBe(true);

    // Advance 35s so pre-expiry refresh triggers heartbeatPlayback
    await act(async () => {
      vi.advanceTimersByTime(36_000);
      await Promise.resolve();
    });

    expect(video.getAttribute('src')).toBe('https://r2.example.com/v2-renewed.mp4');

    // Simulate browser resetting currentTime & playbackRate on new src load before loadedMetadata/canPlay
    video.currentTime = 0;
    video.playbackRate = 1;

    act(() => {
      fireEvent.loadedMetadata(video);
    });
    expect(video.currentTime).toBe(85);
    expect(video.playbackRate).toBe(1.5);

    // Simulate iOS Safari dropping position between loadedMetadata and canPlay
    video.currentTime = 0;
    act(() => {
      fireEvent.canPlay(video);
    });
    expect(video.currentTime).toBe(85);
    expect(video.playbackRate).toBe(1.5);
    expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  it('uses fetch keepalive with Bearer header (and no ?token=) on pagehide and does not fire duplicate request on unmount', async () => {
    window.localStorage.setItem('student_token', 'tok+abc/123');
    const fetchSpy = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/beacon.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-beacon',
    });

    const { unmount } = render(<VideoLessonPlayer lessonId="lesson-beacon" durationSec={100} />);
    await screen.findByLabelText(/Lesson video content/i);

    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });

    const progressCallsAfterPageHide = fetchSpy.mock.calls.filter(([url]) =>
      String(url).includes('/progress'),
    );
    expect(progressCallsAfterPageHide).toHaveLength(1);
    const [calledUrl, calledInit] = progressCallsAfterPageHide[0];
    expect(String(calledUrl)).toMatch(/\/student\/learning\/lessons\/lesson-beacon\/progress$/);
    expect(String(calledUrl)).not.toContain('?token=');
    expect(calledInit).toMatchObject({
      method: 'POST',
      keepalive: true,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer tok+abc/123',
      },
    });
    expect(JSON.parse(String(calledInit?.body))).toEqual({
      secondsWatched: 0,
      maxPositionSec: 0,
      completed: false,
    });

    unmount();
    const progressCallsAfterUnmount = fetchSpy.mock.calls.filter(([url]) =>
      String(url).includes('/progress'),
    );
    expect(progressCallsAfterUnmount).toHaveLength(1);
  });

  it('attributes lesson A final progress strictly to lesson A on rapid switch to lesson B', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValue({
      status: 'READY',
      url: 'https://r2.example.com/switch.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-switch',
    });

    const onProgressA = vi.fn();
    const onProgressB = vi.fn();

    const { rerender } = render(
      <VideoLessonPlayer
        lessonId="lesson-A"
        initialSeconds={0}
        durationSec={100}
        onProgress={onProgressA}
      />,
    );

    const video = (await screen.findByLabelText(/Lesson video content/i)) as HTMLVideoElement;
    Object.defineProperty(video, 'duration', { value: 100, configurable: true, writable: true });

    act(() => {
      fireEvent.loadedMetadata(video);
      video.currentTime = 2;
      fireEvent.timeUpdate(video);
      video.currentTime = 4;
      fireEvent.timeUpdate(video);
    });

    rerender(
      <VideoLessonPlayer
        lessonId="lesson-B"
        initialSeconds={0}
        durationSec={100}
        onProgress={onProgressB}
      />,
    );

    expect(onProgressA).toHaveBeenCalledWith(
      expect.objectContaining({ secondsWatched: 4, maxPositionSec: 4 }),
    );
    expect(onProgressB).not.toHaveBeenCalled();
  });

  it('auto-next countdown triggers, emits onPlaybackProgress, and can be cancelled', async () => {
    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/autonext.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-autonext',
    });

    const onNextLesson = vi.fn();
    const onPlaybackProgress = vi.fn();

    render(
      <VideoLessonPlayer
        lessonId="lesson-autonext"
        durationSec={100}
        nextLessonTitle="Advanced TypeScript Patterns"
        onNextLesson={onNextLesson}
        onPlaybackProgress={onPlaybackProgress}
      />,
    );

    const video = (await screen.findByLabelText(/Lesson video content/i)) as HTMLVideoElement;

    act(() => {
      fireEvent.ended(video);
    });

    expect(onPlaybackProgress).toHaveBeenCalledWith(
      expect.objectContaining({
        durationSec: 100,
        isEnded: true,
      }),
    );

    expect(screen.getByText(/Next lesson in 5.../i)).toBeInTheDocument();
    expect(screen.getByText('Advanced TypeScript Patterns')).toBeInTheDocument();

    const cancelBtn = screen.getByRole('button', { name: /cancel/i });
    expect(cancelBtn).toBeInTheDocument();

    act(() => {
      fireEvent.click(cancelBtn);
    });

    expect(screen.queryByText(/Next lesson in/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Video ended/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /replay/i })).toBeInTheDocument();
    expect(onNextLesson).not.toHaveBeenCalled();
  });

  it('error state renders with retry action', async () => {
    vi.mocked(learningApi.getPlayback).mockRejectedValueOnce(new Error('Network timeout'));

    render(<VideoLessonPlayer lessonId="lesson-error" />);

    expect(await screen.findByText(/Unable to load video playback/i)).toBeInTheDocument();
    expect(screen.getByText(/Network timeout/i)).toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: /try again/i });
    expect(retryBtn).toBeInTheDocument();

    vi.mocked(learningApi.getPlayback).mockResolvedValueOnce({
      status: 'READY',
      url: 'https://r2.example.com/retry-success.mp4',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      leaseId: 'lease-rec',
    });

    act(() => {
      fireEvent.click(retryBtn);
    });

    const video = await screen.findByLabelText(/Lesson video content/i);
    expect(video).toBeInTheDocument();
    expect(video.getAttribute('src')).toBe('https://r2.example.com/retry-success.mp4');
  });
});
