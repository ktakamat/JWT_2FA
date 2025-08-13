export interface UserType {
  email: string;
  password: string;
  twoFA: {
    enabled: boolean;
    secret: string;
  };
}

export const User: UserType[] = [
  {
    email: 'ktakamat@gmail.com',
    password: '123456789',
    twoFA: {
      enabled: false,
      secret: '',
    },
  },
];
