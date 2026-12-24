/* Zálohy ako skutočný súbor: na telefóne cez systémové zdieľanie (Disk, Súbory,
   správa…), na webe cez zdieľanie alebo stiahnutie. */
import { Share } from '@capacitor/share';
import { isNativePlatform } from './platform.js';

const cancelled = (error) => error?.name === 'AbortError' || /cancel/i.test(String(error?.message || ''));

export const downloadFile = (name, text) => {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'saved';
};

/* Vráti 'shared', 'saved' alebo 'cancelled'; chybu vyhodí volajúcemu. */
export const sendFile = async (name, text, title) => {
    try {
        if (isNativePlatform) {
            const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem');
            const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
            await Share.share({ title, dialogTitle: title, files: [uri] });
            return 'shared';
        }
        const file = new File([text], name, { type: 'application/json' });
        if (window.matchMedia?.('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title });
            return 'shared';
        }
        return downloadFile(name, text);
    } catch (error) {
        if (cancelled(error)) return 'cancelled';
        throw error;
    }
};

export const readFile = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
});
