import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * next/link without automatic prefetching. Prefetching fetches every link in
 * view, which multiplies hosting requests (a share list would prefetch every
 * share). Pages still load on click.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
