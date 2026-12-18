'use client';

import { Component, useEffect, useState, type ComponentProps, type ComponentType, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import type Player from './VideoPlayer';

type Props = ComponentProps<typeof Player>;

/** The player's code, once it has arrived */
let loaded: ComponentType<Props> | null = null;
let loading: Promise<unknown> | null = null;

/** Starts downloading the player's code, once (a failed download is tried again next time). Safe to call often. */
export function preloadVideoPlayer() {
  loading ??= import('./VideoPlayer').then(
    (module) => {
      loaded = module.default;
    },
    () => {
      loading = null;
    },
  );
}

/** Downloads the player's code once the page is idle, so that the first tap on a video opens it at once */
export function usePreloadVideoPlayer() {
  useEffect(() => {
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(preloadVideoPlayer, { timeout: 3000 });
      return () => cancelIdleCallback(id);
    }
    // Safari has no requestIdleCallback
    const id = setTimeout(preloadVideoPlayer, 2000);
    return () => clearTimeout(id);
  }, []);
}

// Opened before its code has arrived: it shows as soon as the code does. Made anew after a failed download, which
// next/dynamic would otherwise remember, so that the next tap tries again.
const makeWaitingPlayer = () => dynamic(() => import('./VideoPlayer'), { ssr: false });
let WaitingPlayer = makeWaitingPlayer();

/** Closes the player, rather than showing the page's error screen, when its code could not be downloaded */
class CloseOnError extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * The full-screen video player (VideoPlayer.tsx), downloaded apart from the pages that list videos, which then load
 * faster: when the page is idle, or the moment a video is touched.
 */
export default function LazyVideoPlayer(props: Props) {
  // Chosen once per opening, so the player never changes type, and loses what it was doing, while open. With its
  // code already here, the player starts within the tap itself, which phones need to allow sound.
  const [Ready] = useState(() => loaded ?? WaitingPlayer);
  return (
    <CloseOnError
      onError={() => {
        WaitingPlayer = makeWaitingPlayer();
        props.onClose();
      }}
    >
      <Ready {...props} />
    </CloseOnError>
  );
}
