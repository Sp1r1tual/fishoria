const SHOWN_KEY = 'fishoria_intro_shown';

export const isIntroDue = () => !sessionStorage.getItem(SHOWN_KEY);

export const markIntroShown = () => sessionStorage.setItem(SHOWN_KEY, 'true');
