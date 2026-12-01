/*
  Lithium status, shown on everyone's dashboard. Update it after each client update.
    state:   'working'  (green)  Lithium works with the current client version
             'updating' (yellow) the client updated; we're updating Lithium
             'down'     (red)    Lithium doesn't work right now
    roblox:  the client version Lithium supports
    note:    optional short message, e.g. 'Update out in a few hours'
    updated: the day you last changed this, 'YYYY-MM-DD'
*/
window.LITHIUM_STATUS = {
  state: 'working',
  roblox: '0.749.0.7491426',
  note: '',
  updated: '2026-12-01'
};
