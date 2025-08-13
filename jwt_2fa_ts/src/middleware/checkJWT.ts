import { FastifyRequest, FastifyReply } from 'fastify';

export const checkJWT = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    await request.jwtVerify();
  } catch (err) {
    reply.code(401).send({ message: '認証エラー: トークンが無効または未送信です' });
  }
};