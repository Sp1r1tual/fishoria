const SHOWN_KEY = 'fishoria_intro_shown';

/** Once per visit: a reloaded page must not make the player wait again. */
export const isIntroDue = () => !sessionStorage.getItem(SHOWN_KEY);

export const markIntroShown = () => sessionStorage.setItem(SHOWN_KEY, 'true');
