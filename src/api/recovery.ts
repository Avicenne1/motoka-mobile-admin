import {apiClient} from './client';

export type Space='voyageur'|'professionnel';
const anonymous={headers:{Authorization:null}};
export const recovery={
  async request(espace:Space,email:string) {
    await apiClient.post('/mot-de-passe/code',{espace,email:email.trim()},anonymous);
  },
  async reset(espace:Space,email:string,code:string,password:string,password_confirmation:string) {
    await apiClient.post('/mot-de-passe/reinitialiser',
      {espace,email:email.trim(),code:code.trim(),password,password_confirmation},anonymous);
  },
};
