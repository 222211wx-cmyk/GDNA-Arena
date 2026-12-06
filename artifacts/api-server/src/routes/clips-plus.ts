import { Router, type IRouter } from "express";
// clips-plus: self-contained copy of the arene-gdna-clips features. Own schema (clips_plus), own routes, nothing shared with the original Clips.
import clipsPlus from "../../clips-plus/server.js";

const router: IRouter = Router();
router.use("/clips-plus", clipsPlus);

export default router;
