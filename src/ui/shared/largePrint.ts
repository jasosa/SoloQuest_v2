import { createContext, useContext } from 'react';

/** True while the play screen is in large print (quest setting). Read by notes that size themselves. */
export const LargePrintContext = createContext(false);
export const useLargePrint = (): boolean => useContext(LargePrintContext);
