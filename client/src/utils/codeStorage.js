// Saves a player's code in localStorage so it survives a page refresh.
// Keys include the room code and user id, so different battles and accounts never mix.
// Each language is saved separately, so switching languages does not lose work.

const codeKey = (roomCode, userId, language) => `codearena_code:${roomCode}:${userId}:${language}`
const languageKey = (roomCode, userId) => `codearena_lang:${roomCode}:${userId}`

export function loadCode(roomCode, userId, language) {
  return localStorage.getItem(codeKey(roomCode, userId, language))
}

export function saveCode(roomCode, userId, language, code) {
  localStorage.setItem(codeKey(roomCode, userId, language), code)
}

export function loadLanguage(roomCode, userId) {
  return localStorage.getItem(languageKey(roomCode, userId))
}

export function saveLanguage(roomCode, userId, language) {
  localStorage.setItem(languageKey(roomCode, userId), language)
}
