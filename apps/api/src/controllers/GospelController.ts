import type { FastifyReply, FastifyRequest } from "fastify";
import type { Container } from "../container.js";
import { AppError } from "../domain/errors.js";
import { attachUploadSchema } from "../dtos/song.dto.js";
import { gospelBodySchema, gospelIdParamSchema, gospelPatchSchema, gospelUploadRequestSchema, listGospelsQuerySchema } from "../dtos/gospel.dto.js";
import { validate } from "../http/validate.js";
import { requireAuth } from "../middlewares/auth.js";

/** Evangelhos: leitura para quem está logado; cadastro e PDF só admin (sob /admin). */
export class GospelController {
  constructor(private readonly c: Container) {}

  private id = (req: FastifyRequest) => validate(gospelIdParamSchema, req.params).id;

  list = async (req: FastifyRequest) => this.c.actions.listGospels.execute(validate(listGospelsQuerySchema, req.query), { admin: false });
  get = async (req: FastifyRequest) => ({ gospel: await this.c.actions.getGospel.execute(this.id(req)) });

  adminList = async (req: FastifyRequest) => this.c.actions.listGospels.execute(validate(listGospelsQuerySchema, req.query), { admin: true });
  create = async (req: FastifyRequest, reply: FastifyReply) => {
    const gospel = await this.c.actions.createGospel.execute(requireAuth(req).userId, validate(gospelBodySchema, req.body));
    return reply.status(201).send({ gospel });
  };
  patch = async (req: FastifyRequest) => ({
    gospel: await this.c.actions.updateGospel.execute(requireAuth(req).userId, this.id(req), validate(gospelPatchSchema, req.body)),
  });
  remove = async (req: FastifyRequest, reply: FastifyReply) => {
    await this.c.actions.deleteGospel.execute(this.id(req));
    return reply.status(204).send();
  };

  /** multipart/form-data com o campo "file" (até 4 MB). */
  uploadPdf = async (req: FastifyRequest) => {
    const id = this.id(req);
    const file = await req.file();
    if (!file || file.fieldname !== "file") throw new AppError("VALIDATION_ERROR", 'Envie o arquivo no campo "file".');
    let data: Buffer;
    try {
      data = await file.toBuffer();
    } catch {
      throw new AppError("INVALID_FILE", "Arquivo grande demais.");
    }
    return { gospel: await this.c.actions.uploadGospelPdf.execute(requireAuth(req).userId, id, data) };
  };
  uploadTicket = async (req: FastifyRequest) => this.c.actions.createGospelUpload.execute(this.id(req), validate(gospelUploadRequestSchema, req.body));
  attachUpload = async (req: FastifyRequest) => ({
    gospel: await this.c.actions.attachGospelUpload.execute(requireAuth(req).userId, this.id(req), validate(attachUploadSchema, req.body).url),
  });
}
