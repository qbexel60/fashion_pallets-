import { Play } from 'lucide-react';
import { VIDEO_KIND_LABEL, formatDuration, type GalleryVideo } from '@/lib/gallery-shared';
import { cn } from '@/lib/utils';

const badge =
  'inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2 py-0.5 font-sans text-[11px] font-medium text-white ring-1 ring-white/15 backdrop-blur-md';

/** "Pre-order", "Real", "Review" or "● Live" */
export function KindBadge({ video, className }: { video: GalleryVideo; className?: string }) {
  return (
    <span className={cn(badge, className)}>
      {video.kind === 'live' && <span className="h-1.5 w-1.5 rounded-full bg-[#ff3b30]" aria-hidden />}
      {VIDEO_KIND_LABEL[video.kind]}
    </span>
  );
}

/** "▶ 1:09" */
export function DurationBadge({ video, className }: { video: GalleryVideo; className?: string }) {
  return (
    <span className={cn(badge, 'gap-1 tabular-nums', className)}>
      <Play className="h-2.5 w-2.5 fill-current" aria-hidden />
      {formatDuration(video.duration)}
    </span>
  );
}
