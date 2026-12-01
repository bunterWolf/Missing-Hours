// Figma: SettingRow 84699:2276; spacing and rows without a switch from the Claude Design settings canvas
// ("Einstellungen · alle Vertriebswege und Zustände", variant without dividers)
import React from 'react';
import './SettingRow.css';

// One settings entry: optional leading control (e.g. a Toggle), title and description,
// plus optional extra content below the description (children), e.g. a SegmentedControl or a button.
// Without a control the row starts flush left.
export default function SettingRow({ control, title, description, children }) {
  return (
    <div className="wm-setting-row">
      {control}
      <div className="wm-setting-row-text">
        <div className="wm-setting-row-title text-m-primary">{title}</div>
        {description && <div className="wm-setting-row-description text-m-default">{description}</div>}
        {children}
      </div>
    </div>
  );
}
