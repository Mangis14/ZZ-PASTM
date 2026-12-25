/* Hotová postava k družine: z tohto denníka (`mine`), zo starej appky alebo z iného
   zariadenia. Kto do družiny ešte len vstupuje, prevezme si ju cez `onPick`. */
import React, { useState } from 'react';
import { bringReady } from '../../state/actions/party.js';
import { addCharacter } from '../../state/characters.js';
import { useParty } from '../../state/party.js';
import { counted, plural } from '../../utils/format.js';
import BackupInput from '../../parts/BackupInput.jsx';
import Sheet from '../../ui/Sheet.jsx';
import { Button } from '../../ui/kit.jsx';
import { ArrowLeft, Plus } from '../../ui/icons.jsx';
import { CharRow, useOwn } from './CharPick.jsx';

const People = ({ list, onChoose }) => (
    <ul>{list.map((char, index) => <CharRow key={char.id || index} char={char} onClick={() => onChoose(char)}><Plus size={23} className="shrink-0 text-fl-primary" /></CharRow>)}</ul>
);

const BringSheet = ({ mine = false, onPick = bringReady, onClose }) => {
    const going = useParty(state => state.chars);
    const all = useOwn();
    const own = mine ? all.filter(({ id }) => !going.includes(id)) : [];
    const [found, setFound] = useState(null); // v zálohe ich je viac
    return (
        <Sheet title="Přivést postavu" onClose={onClose}>
            {(close) => {
                const load = (char) => close(() => onPick(addCharacter(char).id));
                return found ? (
                    <div className="animate-ink-in">
                        <p className="mb-1.5 text-[16.5px] font-bold leading-snug">V záloze {plural(found.length, ['je', 'jsou', 'je'])} {counted(found.length, ['postava', 'postavy', 'postav'])}. Kdo jde s družinou?</p>
                        <People list={found} onChoose={load} />
                        <Button kind="paper" icon={ArrowLeft} className="mt-2" onClick={() => setFound(null)}>Jiná záloha</Button>
                    </div>
                ) : (
                    <>
                        {own.length > 0 && <div className="border-b border-fl-border/45"><People list={own} onChoose={({ id }) => close(() => onPick(id))} /></div>}
                        <BackupInput onRead={characters => (characters.length > 1 ? setFound(characters) : load(characters[0]))} />
                    </>
                );
            }}
        </Sheet>
    );
};

export default BringSheet;
