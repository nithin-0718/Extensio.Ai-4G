# Extensio.ai - AI-Powered Chrome Extension Generator

An intelligent platform that generates complete, production-ready Chrome extensions using AI. Simply describe what you want your extension to do, and Extensio.ai automatically generates the entire extension code including manifest, UI, and functionality.

## 🌟 Features

- **AI-Powered Generation**: Uses advanced LLM (Llama 3.1 70B) via OpenRouter API to generate Chrome extensions from text prompts
- **Smart Local Fallback Engine**: Zero-downtime system that automatically generates production-ready extensions even when offline or if API quotas fail
- **Built-in Smart Extension Templates**: Pre-configured engines for YouTube Shorts Blocker, Word & Character Counter, Website Active Time Tracker, Dark Mode Enforcer, Password Generator, and Task Manager
- **Complete Extension Generation**: Creates full Chrome extensions with:
  - `manifest.json` (Manifest V3)
  - `popup.html` & `popup.js`
  - `content.js` (with SPA navigation & MutationObserver debouncing)
  - `background.js` (when needed)
  - `content.css` (when needed)
- **User Authentication**: Sign up, login, and manage your extension generation history
- **One-Click Download**: Generates and downloads extensions as ready-to-install ZIP files
- **Security First**: Code sanitization, defensive message passing, and PBKDF2-SHA512 password security
- **Extension Updates**: Modify existing extensions with natural language prompts
- **Modern UI**: Glassmorphic dark theme interface
- **Docker Ready**: Deploy with Docker Compose

## 🚀 Quick Start

### Prerequisites
- Node.js 16+
- npm or yarn
- OpenRouter API key ([Get one here](https://openrouter.ai))

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd zaalima-Extensio.Ai-4G
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Create `.env` file**
   ```bash
   OPENROUTER_API_KEY=your_api_key_here
   PORT=5000
   NODE_ENV=development
   ```

4. **Start the server**
   ```bash
   npm start
   ```

5. **Open in browser**
   Navigate to `http://localhost:5000`

### Docker Deployment

```bash
docker-compose up -d
```

This will start the application on port 5000.

## 📋 Project Structure

```
.
├── server.js                    # Main Express server
├── ai.js                        # AI generation logic using OpenRouter
├── package.json                 # Dependencies & scripts
├── dockerfile                   # Docker configuration
├── docker-compose.yml           # Docker Compose setup
│
├── frontend/
│   └── index.html               # Main UI with glassmorphic design
│
├── routes/
│   └── generate.js              # ZIP generation endpoint
│
├── services/
│   ├── db.js                    # User authentication & management
│   ├── fileWriter.js            # File system operations
│   ├── securitySanitizer.js     # Code sanitization
│   └── zipService.js            # ZIP compression
│
├── users.json                   # User database (JSON)
└── tmp/                         # Temporary extension files
```

## 🔌 API Endpoints

### Authentication
- **POST** `/api/auth/signup` - Register new user
- **POST** `/api/auth/login` - User login

### Extension Generation
- **POST** `/api/generate` - Generate Chrome extension
  - Body: `{ files: {...}, prompt?: "optional update" }`
  - Returns: ZIP file download

## 💻 Usage

### Generate an Extension

1. **Visit the UI** at `http://localhost:5000`
2. **Enter your prompt** (e.g., "Create a todo list extension that saves tasks locally")
3. **Click Generate**
4. **Download** the ZIP file
5. **Install in Chrome**:
   - Open `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select the extracted extension folder

### Example Prompts

- "Build a password generator extension with dark mode"
- "Create a markdown preview extension for GitHub"
- "Generate a color picker extension for web designers"
- "Build a news aggregator for tech articles"

## 🛡️ Security Features

- **Code Sanitization**: All generated code is validated and sanitized
- **Password Hashing**: User passwords are hashed with PBKDF2-SHA512
- **Input Validation**: All API inputs are validated
- **Secure Headers**: CORS configured for safe cross-origin requests
- **No Dynamic Execution**: Generated extensions follow Chrome security best practices

## 🎨 Technology Stack

### Backend
- **Express.js** 5.2.1 - Web framework
- **Node.js** - Runtime environment
- **AI Integration**: OpenRouter API (Meta Llama 3.1 70B), `@google/generative-ai` (Gemini), `@openai/sdk`, `@anthropic-ai/sdk`
- **Smart Fallback Engine**: Local intent analyzer & code generator for zero-downtime offline execution

### Frontend
- **Vanilla HTML/CSS/JS** - High-performance, framework-free client interface
- **Modern CSS3** - Custom Glassmorphic theme with smooth animations & tokens

### Utilities
- **archiver** 7.0.1 - Dynamic ZIP archive streaming
- **axios** 1.15.0 - HTTP requests
- **uuid** 8.3.2 - Unique user & session identification
- **fs-extra** 11.3.4 - Async file system operations
- **dotenv** 17.4.2 - Environment variable orchestration
- **cors** 2.8.6 - Cross-origin resource security

### DevOps
- **Docker** - Application containerization
- **Docker Compose** - Container orchestration

## 📦 Dependencies

See [package.json](package.json) for the complete list. Key dependencies:

```json
{
  "express": "^5.2.1",
  "@google/generative-ai": "^0.24.1",
  "openai": "^6.34.0",
  "@anthropic-ai/sdk": "^0.90.0",
  "axios": "^1.15.0",
  "archiver": "^7.0.1",
  "dotenv": "^17.4.2",
  "fs-extra": "^11.3.4",
  "uuid": "^8.3.2",
  "cors": "^2.8.6"
}
```

## ⚙️ Environment Variables

```env
# Required
OPENROUTER_API_KEY=your_key_here

# Optional
PORT=5000                          # Server port (default: 5000)
NODE_ENV=development              # Environment (development/production)
```

## 🔄 Extension Update Workflow

1. Download an extension generated by Extensio.ai
2. Make local modifications
3. Re-upload or provide your prompt with requested changes
4. Extensio.ai merges changes while maintaining security

## 📝 Generated Extension Format

Every generated extension follows this structure:

```
extension/
├── manifest.json         # Chrome extension manifest (MV3)
├── popup.html           # Extension popup UI
├── popup.js             # Popup functionality
├── content.js           # Content script for page manipulation
├── background.js        # Background service worker (optional)
└── content.css          # Styles (optional)
```

### Example manifest.json (MV3)
```json
{
  "manifest_version": 3,
  "name": "Generated Extension",
  "version": "1.0",
  "permissions": ["activeTab", "scripting"],
  "action": {
    "default_popup": "popup.html",
    "default_title": "Your Extension"
  }
}
```

## 🐛 Troubleshooting

### "Extension not loading"
- Ensure you've extracted the ZIP file
- Go to `chrome://extensions/` and enable "Developer mode"
- Click "Load unpacked" and select the folder

### "API Key Error or Offline Mode"
- Verify `OPENROUTER_API_KEY` is set in `.env` and has active quota at [OpenRouter](https://openrouter.ai).
- If the API key is missing or invalid, the **Smart Local Extension Engine** automatically intercepts generation to produce a fully functional Manifest V3 extension offline without interrupting application execution.

### "File not found errors"
- Ensure `/tmp` directory exists: `mkdir -p tmp`
- Check file permissions: `chmod -R 755 tmp`

### "Port already in use"
- Change PORT in `.env` to an available port
- Or kill existing process: `lsof -ti:5000 | xargs kill -9`

## 📚 API Documentation

### Generate Extension
```bash
POST /api/generate
Content-Type: application/json

{
  "files": {
    "manifest.json": "{ ... }",
    "popup.html": "<html>...</html>",
    "popup.js": "console.log('...')",
    "content.js": "..."
  }
}
```

**Response**: ZIP file attachment ready for download

### Sign Up
```bash
POST /api/auth/signup
Content-Type: application/json

{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "secure_password"
}
```

### Login
```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "secure_password"
}
```

## 🚀 Deployment

### Production Checklist
- [ ] Set `NODE_ENV=production`
- [ ] Use strong `OPENROUTER_API_KEY`
- [ ] Enable HTTPS in production
- [ ] Set appropriate CORS origins
- [ ] Use environment variables for sensitive data
- [ ] Regular backups of `users.json`

### Using Docker
```bash
# Build image
docker build -t extensio-ai .

# Run container
docker run -p 5000:5000 \
  -e OPENROUTER_API_KEY=your_key \
  extensio-ai
```

## 🤝 Contributing

Contributions are welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## 📄 License

ISC License - See LICENSE file for details

## 🔗 Useful Links

- [Chrome Extension Documentation](https://developer.chrome.com/docs/extensions/)
- [OpenRouter API Docs](https://openrouter.ai/docs)
- [Express.js Documentation](https://expressjs.com/)
- [Chrome Manifest V3 Guide](https://developer.chrome.com/docs/extensions/mv3/)

## 📧 Support

For issues, questions, or suggestions:
- Open an issue on GitHub
- Check existing documentation
- Review generated extension examples

---

**Happy Extension Building! 🎉**