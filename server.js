import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';

const { MONGO_URI, JWT_SECRET, CLIENT_ORIGIN, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET || JWT_SECRET.length < 32 || JWT_SECRET.startsWith('replace_')) {
  throw new Error('Set MONGO_URI and a unique JWT_SECRET (at least 32 characters) in .env');
}
const app = express();
app.use(cors({ origin: CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '32kb' }));
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false }
}, { timestamps: true });
const owner = { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true };
const taskSchema = new mongoose.Schema({ owner, title: { type: String, required: true, trim: true, maxlength: 150 }, completed: { type: Boolean, default: false } }, { timestamps: true });
const noteSchema = new mongoose.Schema({ owner, title: { type: String, required: true, trim: true, maxlength: 150 }, content: { type: String, default: '', maxlength: 5000 } }, { timestamps: true });
const imageSchema = new mongoose.Schema({ owner, mime: String, data: Buffer }, {timestamps:true});
const Image = mongoose.model('Image', imageSchema);
const User = mongoose.model('User', userSchema);
const Task = mongoose.model('Task', taskSchema);
const Note = mongoose.model('Note', noteSchema);
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const clean = (v) => typeof v === 'string' ? v.trim() : '';
const emailOf = (v) => clean(v).toLowerCase();
const tokenFor = (user) => jwt.sign({ sub: user.id }, JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email });
async function auth(req, res, next) {
  const match = /^Bearer (\S+)$/.exec(req.get('Authorization') || '');
  if (!match) return res.status(401).json({ message: 'Login required' });
  try {
    const payload = jwt.verify(match[1], JWT_SECRET, { algorithms: ['HS256'] });
    if (!mongoose.isValidObjectId(payload.sub)) throw new Error('Invalid subject');
    if (!await User.exists({_id:payload.sub})) return res.status(401).json({message:'Account no longer exists'});
    req.userId = payload.sub; next();
  } catch { res.status(401).json({ message: 'Invalid or expired token' }); }
}
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.post('/api/auth/register', wrap(async (req, res) => {
  const name = clean(req.body?.name), email = emailOf(req.body?.email), password = req.body?.password;
  if (!name || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72)
    return res.status(400).json({ message: 'Enter a name, valid email, and password of at least 8 characters (max 72 bytes).' });
  if (await User.exists({ email })) return res.status(409).json({ message: 'Email already registered' });
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
  res.status(201).json({ user: publicUser(user), token: tokenFor(user) });
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const email = emailOf(req.body?.email), password = req.body?.password;
  if (typeof password !== 'string' || Buffer.byteLength(password) > 72) return res.status(400).json({ message: 'Invalid credentials' });
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: 'Invalid email or password' });
  res.json({ user: publicUser(user), token: tokenFor(user) });
}));
function fields(body, kind, creating) {
  const b = body || {}, out = {};
  if (creating || Object.hasOwn(b, 'title')) {
    out.title = clean(b.title);
    if (!out.title || out.title.length > 150) throw Object.assign(new Error('Title must contain 1–150 characters'), { status: 400 });
  }
  if (kind === 'task' && Object.hasOwn(b, 'completed')) {
    if (typeof b.completed !== 'boolean') throw Object.assign(new Error('completed must be true or false'), { status: 400 });
    out.completed = b.completed;
  }
  if (kind === 'note' && Object.hasOwn(b, 'content')) {
    if (typeof b.content !== 'string' || b.content.length > 5000) throw Object.assign(new Error('Content must be text, max 5000 characters'), { status: 400 });
    out.content = b.content;
  }
  if (!creating && !Object.keys(out).length) throw Object.assign(new Error('No valid fields supplied'), { status: 400 });
  return out;
}
function crud(path, Model, kind) {
  const router = express.Router();
  router.use(auth);
  router.param('id', (req, res, next, id) => mongoose.isValidObjectId(id) ? next() : res.status(400).json({ message: 'Invalid ID' }));
  const filter = req => ({ _id: req.params.id, owner: req.userId });
  router.get('/', wrap(async (req, res) => res.json(await Model.find({ owner: req.userId }).sort({ createdAt: -1 }))));
  router.post('/', wrap(async (req, res) => res.status(201).json(await Model.create({ ...fields(req.body, kind, true), owner: req.userId }))));
  router.get('/:id', wrap(async (req, res) => {
    const item = await Model.findOne(filter(req));
    return item ? res.json(item) : res.status(404).json({ message: 'Item not found' });
  }));
  router.put('/:id', wrap(async (req, res) => {
    const item = await Model.findOneAndUpdate(filter(req), { $set: fields(req.body, kind, false) }, { new: true, runValidators: true });
    return item ? res.json(item) : res.status(404).json({ message: 'Item not found' });
  }));
  router.delete('/:id', wrap(async (req, res) => {
    const item = await Model.findOneAndDelete(filter(req));
    return item ? res.status(204).end() : res.status(404).json({ message: 'Item not found' });
  }));
  app.use(path, router);
}
crud('/api/tasks', Task, 'task');
crud('/api/notes', Note, 'note');
// User management: registration creates a user; self-service read/update/delete.
app.get('/api/users/me', auth, wrap(async (req,res)=>res.json(publicUser(await User.findById(req.userId)))));
app.put('/api/users/me', auth, wrap(async (req,res)=>{
  const name=clean(req.body?.name), email=emailOf(req.body?.email);
  if (!name || name.length>80 || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({message:'Valid name and email required'});
  const user=await User.findById(req.userId).select('+passwordHash');
  if (!user || typeof req.body?.password!=='string' || Buffer.byteLength(req.body.password)>72 || !await bcrypt.compare(req.body.password,user.passwordHash)) return res.status(403).json({message:'Current password required'});
  user.name=name; user.email=email; await user.save(); res.json(publicUser(user));
}));
app.delete('/api/users/me', auth, wrap(async (req,res)=>{
  const user=await User.findById(req.userId).select('+passwordHash');
  if (!user || typeof req.body?.password!=='string' || Buffer.byteLength(req.body.password)>72 || !await bcrypt.compare(req.body.password,user.passwordHash)) return res.status(403).json({message:'Current password required'});
  await Promise.all([Task.deleteMany({owner:req.userId}),Note.deleteMany({owner:req.userId}),Image.deleteMany({owner:req.userId})]);
  await user.deleteOne(); res.status(204).end();
}));
// Image upload: private per account, maximum 2 MB, one image per request.
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:2*1024*1024,files:1,fields:0,parts:2},fileFilter:(req,file,cb)=>['image/png','image/jpeg'].includes(file.mimetype)?cb(null,true):cb(Object.assign(new Error('Only PNG and JPEG allowed'),{status:400}))});
function validImage(file){
  if(!file) return false;
  const b=file.buffer;
  return file.mimetype==='image/png' ? b.length>=8 && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : b.length>=3 && b[0]===255 && b[1]===216 && b[2]===255;
}
app.post('/api/images',auth,upload.single('image'),wrap(async(req,res)=>{
  if(!validImage(req.file)) return res.status(400).json({message:'Choose a valid PNG or JPEG image'});
  if(await Image.countDocuments({owner:req.userId})>=10) return res.status(409).json({message:'Delete an image before adding another (limit 10)'});
  const image=await Image.create({owner:req.userId,mime:req.file.mimetype,data:req.file.buffer});
  res.status(201).json({_id:image.id,mime:image.mime});
}));
app.get('/api/images',auth,wrap(async(req,res)=>res.json(await Image.find({owner:req.userId}).select('_id mime createdAt').sort({createdAt:-1}))));
app.get('/api/images/:id',auth,wrap(async(req,res)=>{
  if(!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({message:'Invalid ID'});
  const image=await Image.findOne({_id:req.params.id,owner:req.userId});
  if(!image) return res.status(404).json({message:'Image not found'});
  res.set({'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}).type(image.mime).send(image.data);
}));
app.delete('/api/images/:id',auth,wrap(async(req,res)=>{
  if(!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({message:'Invalid ID'});
  const image=await Image.findOneAndDelete({_id:req.params.id,owner:req.userId});
  return image?res.status(204).end():res.status(404).json({message:'Image not found'});
}));
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({message:err.code==='LIMIT_FILE_SIZE'?'Image must be 2 MB or smaller':'Invalid upload'});
  if (err.code === 11000) return res.status(409).json({ message: 'Email already registered' });
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ message: 'Invalid data' });
  if (err.status && err.status < 500) return res.status(err.status).json({ message: err.message });
  console.error(err.message); res.status(500).json({ message: 'Server error' });
});
await mongoose.connect(MONGO_URI);
await User.init();
app.listen(PORT, '127.0.0.1', () => console.log(`API running on http://localhost:${PORT}`));
