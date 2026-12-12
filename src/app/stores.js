import { writable } from 'svelte/store';

// Хранит оптимистичные обновления оценок
// Формат: { [releaseId]: { vote: number, releaseData: object, timestamp: number } }
export const optimisticVotes = writable({});

// Хранит реактивный актуальный URL аватара текущего пользователя
export const userAvatarStore = writable(null);
