import { User } from "../../../types/types";

export interface AuthConfig {
  emailAuth: boolean;
  googleAuth: boolean;
  appleAuth: boolean;
  customDomain: string;
  testMode: boolean;
}