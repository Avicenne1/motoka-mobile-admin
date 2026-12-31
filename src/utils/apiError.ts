import axios from 'axios';

type Failure = { message?: string; errors?: Record<string, string[]> };
const messages: Record<number, string> = {
  401: 'Session expirée. Reconnectez-vous.',
  403: 'Accès refusé.',
  404: 'Ressource introuvable.',
  422: 'Vérifiez les champs du formulaire.',
  429: 'Trop de demandes. Réessayez plus tard.',
};

export function validationFields(error: unknown): Record<string,string> {
  if (!axios.isAxiosError<Failure>(error) || error.response?.status !== 422) return {};
  const fields = error.response.data?.errors;
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return {};
  return Object.fromEntries(Object.entries(fields).flatMap(([key,value])=>{
    const message = Array.isArray(value) ? value.find(item=>typeof item === 'string' && item.trim()) : value;
    return typeof message === 'string' && message.trim() ? [[key,message.trim()]] : [];
  }));
}

export function handleApiError(error: unknown): string {
  if (!axios.isAxiosError<Failure>(error)) {
    return error instanceof Error ? error.message : 'Erreur inattendue.';
  }
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return 'Le serveur met trop de temps à répondre.';
  if (!error.response) return 'Impossible de joindre le serveur. Vérifiez votre connexion.';
  const { status, data } = error.response;
  if (status >= 500) return 'Erreur du serveur. Réessayez plus tard.';
  const field = Object.values(validationFields(error))[0];
  return field || data?.message || messages[status] || 'Échec de la requête.';
}
