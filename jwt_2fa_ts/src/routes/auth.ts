import { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import isEmail from 'validator/lib/isEmail';
import { User } from '../db/User';
import { authenticator } from 'otplib';
import qrcode from 'qrcode';

type RegisterBody = {
    email?: string;
    password?: string;
};

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret';

const authRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.get('/', async (_request: FastifyRequest, _reply: FastifyReply) => {
        return 'Hello Authjs';
    });

    fastify.post<{ Body: RegisterBody }>('/register', async (request, reply) => {
        const email = request.body?.email;
        const password = request.body?.password;

        const errors: Array<Record<string, unknown>> = [];
        if (!isEmail(String(email ?? ''))) {
            errors.push({
                type: 'field',
                value: email ?? '',
                msg: 'Invalid value',
                path: 'email',
                param: 'email',
                location: 'body',
            });
        }
        if (typeof password !== 'string' || password.length < 6) {
            errors.push({
                type: 'field',
                value: password ?? '',
                msg: 'Invalid value',
                path: 'password',
                param: 'password',
                location: 'body',
            });
        }
        if (errors.length > 0) {
            reply.code(400);
            return { errors };
        }

        const user = User.find((u: any) => u.email === email);
        if (user) {
            reply.code(400);
            return [
                {
                    message: 'すでにそのユーザーが存在しています。',
                },
            ];
        }

        const hashedPassword = await bcrypt.hash(password!, 10);

        User.push({
            email: email!,
            password: hashedPassword,
            twoFA: {
                enabled: false,
                secret: '',
            },
        });

        const token = await jwt.sign(
            { email },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        return { token };
    });
    fastify.post<{ Body: { email?: string; password?: string } }>(
        '/login',
        async (request, reply) => {
            const { email, password } = request.body;

            const user = User.find((u) => u.email === email);
            if (!user) {
                reply.code(400);
                return [
                    {
                        message: 'そのユーザーは存在しません。',
                    },
                ];
            }

            const isMatch = await bcrypt.compare(password ?? '', user.password);
            if (!isMatch) {
                reply.code(400);
                return [
                    {
                        message: 'パスワードが異なります。',
                    },
                ];
            }

            if (user.twoFA && user.twoFA.enabled) {
                return {
                    message: '2FAコードを入力してください',
                    twoFARequired: true,
                };
            }

            const token = jwt.sign(
                { email: email! },
                JWT_SECRET,
                { expiresIn: '24h' }
            );

            return { token };
        }
    );
    fastify.get('/allUsers', async (_request, _reply) => {
        return User;
    });

    fastify.post<{ Body: { email?: string } }>('/2fa/setup', async (request, reply) => {
        const { email } = request.body;

        const user = User.find((u) => u.email === email);
        if (!user) {
            reply.code(404);
            return { message: 'ユーザーが見つかりません' };
        }

        const secret = authenticator.generateSecret();
        user.twoFA = {
            enabled: false,
            secret,
        };

        const otpauth = authenticator.keyuri(email!, 'MyApp', secret);

        try {
            const qrCodeImageUrl = await qrcode.toDataURL(otpauth);
            return {
                secret,
                otpauth_url: otpauth,
                qrCodeImageUrl,
            };
        } catch (err) {
            request.log.error(err);
            reply.code(500);
            return { message: 'QRコードの生成に失敗しました' };
        }
    });
    fastify.post<{ Body: { email?: string; token?: string } }>('/2fa/verify', async (request, reply) => {
        const { email, token } = request.body;

        const user = User.find((u) => u.email === email);
        if (!user) {
            reply.code(404);
            return { message: 'ユーザーが見つかりません' };
        }

        if (!user.twoFA || !user.twoFA.secret) {
            reply.code(400);
            return { message: '2FAが設定されていません' };
        }

        const isValid = authenticator.verify({
            token: token ?? '',
            secret: user.twoFA.secret,
        });

        if (!isValid) {
            reply.code(400);
            return { message: 'コードが無効です' };
        }

        user.twoFA.enabled = true;
        return { message: '2FAが有効化されました' };
    });
    fastify.post<{ Body: { email?: string; token?: string } }>(
        '/login/2fa',
        async (request, reply) => {
            const { email, token } = request.body;

            const user = User.find((u) => u.email === email);
            if (!user) {
                reply.code(404);
                return { message: 'ユーザーが見つかりません' };
            }

            if (!user.twoFA || !user.twoFA.secret) {
                reply.code(400);
                return { message: '2FAが認定されていません' };
            }

            const isValid = authenticator.verify({
                token: token ?? '',
                secret: user.twoFA.secret,
            });

            if (!isValid) {
                reply.code(400);
                return { message: 'コードが無効です' };
            }

            const jwtToken = jwt.sign(
                { email: email! },
                JWT_SECRET,
                { expiresIn: '24h' }
            );

            return { token: jwtToken };
        }
    );
    fastify.get('/debug/env', async (_request, reply) => {
        return {
            JWT_SECRET: process.env.JWT_SECRET,
        };
    });
};




export default authRoutes;
