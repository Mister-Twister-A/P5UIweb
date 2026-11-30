import { useState, useRef } from 'react';
import StartUI from './StartUI';
import SkillScreen from './SkillScreen';
import ItemScreen from './ItemScreen';
import EquipScreen from './EquipScreen';
import { SK_CAT_SHEET } from './skillTimeline';
import { IT_CAT_SHEET, IT_ICON_SHEET } from './itemTimeline';
import { EQ_CAT_SHEET } from './equipTimeline';

import catSheet from './assets/cat.png';
import bgSheet from './assets/bg.webp';
import num1 from './assets/num1.png';
import num2 from './assets/num2.png';
import skill from './assets/skill.png';
import item from './assets/item.png';
import conf from './assets/conf.png';
import command from './assets/command.png';
import yen from './assets/yen.png';
import skillCat from './assets/skillcat.png';
import itemCat from './assets/itemcat.png';
import itemIcons from './assets/itemicons.png';
import equipCat from './assets/equipcat.png';
import teto from './assets/teto.jpg';

import LoadingScreen from './LoadingScreen';

const assets = {
  cat: { src: catSheet, cols: 3, rows: 3, frames: 5, fps: 12, loop: false },
  bg: { src: bgSheet, cols: 5, rows: 9, frames: 44, fps: 39.4 },
  num1: { src: num1 },
  num2: { src: num2 },
  skill: { src: skill },
  item: { src: item },
  conf: { src: conf },
  command: { src: command },
  yen: { src: yen },
  skillcat: { src: skillCat, ...SK_CAT_SHEET },
  itemcat: { src: itemCat, ...IT_CAT_SHEET },
  itemicons: { src: itemIcons, ...IT_ICON_SHEET },
  equipcat: { src: equipCat, ...EQ_CAT_SHEET },
  teto: { src: teto },
};

const fonts = {
  ui: '"Flap Jacks", sans-serif',
  wild: '"CC Wild Words", sans-serif',
  menu: '"Persona 5 Menu", sans-serif',
};

export default function App() {
  const [screen, setScreen] = useState('menu');

  // IMPORTANT: Hooks must be inside the component.
  const startUIRef = useRef(null);

  return (
    <LoadingScreen
      assets={assets}
      onReady={() => startUIRef.current?.replay()}
    >
      <div style={{
        width: 'min(100vw, calc(100vh * 16 / 9))',
        margin: '0 auto',
        position: 'relative'
      }}>

        <StartUI
          ref={startUIRef}
          assets={assets}
          fonts={fonts}
          active={screen === 'menu'}
          onConfirm={(i, id) => setScreen(id === 'conf' ? 'equip' : id)}
          autoPlay={false}
        />

        {screen === 'equip' && (
          <EquipScreen
            assets={assets}
            fonts={fonts}
            style={{ position: 'absolute', left: 0, top: 0 }}
            onExit={() => setScreen('menu')}
          />
        )}

        {screen === 'item' && (
          <ItemScreen
            assets={assets}
            fonts={fonts}
            style={{ position: 'absolute', left: 0, top: 0 }}
            onExit={() => setScreen('menu')}
          />
        )}

        {screen === 'skill' && (
          <SkillScreen
            assets={assets}
            fonts={fonts}
            style={{ position: 'absolute', left: 0, top: 0 }}
            onExit={() => setScreen('menu')}
          />
        )}

      </div>
    </LoadingScreen>
  );
}
