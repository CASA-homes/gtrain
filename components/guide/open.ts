// Opening the guide and the tutorial from anywhere (header, settings menu, contracts page).
export type GuideTab = 'contracts' | 'cap' | 'kt';
export const GUIDE_EVENT = 'khq-guide-open', TUTORIAL_EVENT = 'khq-tutorial-open', TUTORIAL_KEY = 'khq-tutorial-v1';
export const openGuide = (tab: GuideTab = 'contracts') => window.dispatchEvent(new CustomEvent(GUIDE_EVENT, { detail: tab }));
export const openTutorial = () => window.dispatchEvent(new Event(TUTORIAL_EVENT));
