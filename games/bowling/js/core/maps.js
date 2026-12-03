(function () {
  const B = window.Bowling = window.Bowling || {};
  const base = { approach: 4.57, length: 18.29, width: 1.05, gutter: .24 }, lane = (o) => Object.assign({}, base, { obstacles: o });
  const classic = { id: 'classic', name: 'Piste classique', lane: lane([]) };
  const centLane = Object.assign({}, base, { id: 'cent', approach: 6.2, length: 18.29, width: 4.6, gutter: .32, obstacles: [] });
  const cent = { id: 'cent', name: 'Piste cent', lane: centLane };
  B.maps = { classic, cent };
  B.mapList = [
    { id: 'classic', name: classic.name, open: true, need: 0, icon: '🎳', info: '10 frames · Bois' },
    { id: 'cent', name: cent.name, open: false, need: 100, icon: '🎳', info: '10 frames · 100 quilles' },
  ];
})();
