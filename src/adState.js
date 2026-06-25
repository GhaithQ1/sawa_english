let _block = false;
let _appOpenDone = false;
let _appOpenListeners = [];

export const blockAppOpen = () => {
  _block = true;
};

export const consumeBlock = () => {
  const v = _block;
  _block = false;
  return v;
};

export const signalAppOpenDone = () => {
  if (_appOpenDone) return;
  _appOpenDone = true;
  _appOpenListeners.forEach(cb => cb());
  _appOpenListeners = [];
};

export const onAppOpenDone = (cb) => {
  if (_appOpenDone) return cb();
  _appOpenListeners.push(cb);
};
