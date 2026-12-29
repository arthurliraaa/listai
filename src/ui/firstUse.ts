// O passo a passo aparece uma vez por aparelho e pode ser revisto na tela Casa.
const KEY = 'feira.tutorial';

export const sawTutorial = () => localStorage.getItem(KEY) !== null;
export const markTutorial = () => localStorage.setItem(KEY, 'visto');
