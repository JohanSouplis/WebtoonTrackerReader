import { ConnectionFailure, ListGrant } from '../domain/list-account';

export type AuthorizationAnswer =
  | { readonly kind: 'granted'; readonly grant: ListGrant }
  | { readonly kind: ConnectionFailure };

export interface ListAuthorizationPort {
  authorize(): Promise<AuthorizationAnswer>;
}
