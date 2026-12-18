'use client';

import Link from 'next/link';

/**
 * next/link for the root layout's server components (logo, footer, 404 page). A server component that renders
 * next/link directly makes Next look the link up with the home page's script list, so every page downloaded the home
 * page's JavaScript. This module is only used by the layout, so its scripts are the layout's own.
 */
export default Link;
