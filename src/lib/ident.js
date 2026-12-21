import { CONFIG } from '../config'

// Chambre = 3 chiffres : 1er = étage, 2 suivants = numéro (ex. 301)
export const normRoom = (room) => String(room).replace(/\D/g, '')
export const isValidRoom = (room) => /^\d{3}$/.test(normRoom(room))

// Pas d'e-mail pour les étudiants : on fabrique un identifiant technique
// à partir de la chambre + du prénom (deux colocataires = deux prénoms).
function part(s) {
  const ascii = s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
  if (ascii) return ascii
  // Prénom écrit en arabe → on l'encode en hexadécimal
  return Array.from(new TextEncoder().encode(s.trim())).map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const loginEmail = (room, firstName) => `r${normRoom(room)}.${part(firstName.trim())}@${CONFIG.emailDomain}`
