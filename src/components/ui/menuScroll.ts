/**
 * Should a scroll close an open menu? Only a real scroll (isTrusted) of something that holds the trigger
 * (the page, a track list, the drawer body) moves the trigger away from its menu. Scrolls inside other boxes
 * (lyrics, the menu itself) and the app's own synthetic "scroll" pings (useFollowAnchorAnimations sends one
 * every frame while an animation runs) leave the menu open.
 */
export function scrollClosesMenu(e: Pick<Event, 'isTrusted' | 'target'>, trigger: Element | null): boolean {
  return e.isTrusted && trigger !== null && e.target instanceof Node && e.target.contains(trigger)
}
