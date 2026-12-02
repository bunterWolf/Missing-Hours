// Figma: arrow_back 84658:1621, arrow_forward 84664:1382, more_horiz_20 84686:535,
// pause_circle 84678:1461; open_external from the Claude Design settings canvas (not in Figma yet);
// close: Claude Design canvas (artboard "Auswahl Kalkulation · Klick-Dummy")
import React from 'react';
import arrowBack from '../../assets/icons/arrow_back.svg';
import arrowForward from '../../assets/icons/arrow_forward.svg';
import close from '../../assets/icons/close.svg';
import moreHoriz20 from '../../assets/icons/more_horiz_20.svg';
import pauseCircle from '../../assets/icons/pause_circle.svg';
import openExternal from '../../assets/icons/open_external.svg';
import './Icon.css';

const ICONS = {
  arrow_back: arrowBack,
  arrow_forward: arrowForward,
  close,
  more_horiz_20: moreHoriz20,
  pause_circle: pauseCircle,
  open_external: openExternal,
};

// The SVG is used as a mask, so the icon takes the current text color.
// size is the root size of the icon (the Figma icons are 20, open_external is 12, close in the
// selection sum is 14).
export default function Icon({ name, size = 20, className = '' }) {
  const url = ICONS[name];
  if (!url) return null;
  return (
    <span
      className={`wm-icon ${className}`.trim()}
      style={{ '--wm-icon-url': `url("${url}")`, width: size, height: size }}
      aria-hidden="true"
    />
  );
}
