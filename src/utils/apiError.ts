// src/utils/apiError.ts
import { AxiosError } from 'axios';

export const handleApiError = (error: AxiosError): string => {
  if (error.response) {
    if (error.response.data && (error.response.data as any).message) {
      return (error.response.data as any).message;
    }
    return 'Erreur serveur';
  } else if (error.request) {
    return 'Impossible de contacter le serveur';
  } else {
    return 'Erreur inconnue';
  }
};
