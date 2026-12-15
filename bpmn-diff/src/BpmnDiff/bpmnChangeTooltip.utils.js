export function getTooltipAnchorFromListItem(event) {
  const rect = event.currentTarget.getBoundingClientRect();

  return {
    x: Math.min(rect.right + 12, window.innerWidth - 340),
    y: Math.max(rect.top, 8),
  };
}

export function buildChangeTooltipState(change, position) {
  return {
    x: position.x,
    y: position.y,
    ...change,
  };
}
