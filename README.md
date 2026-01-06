# Net Chat Application

A secure, real-time chat application with public and private messaging, image sharing, and IP display.

## Features
- Real-time public and private messaging
- Image sharing with validation
- User IP address display
- Mobile responsive design
- Message history with auto-cleanup
- Security protection against XSS and SQL injection

## Installation

1. **Install Node.js** (version 18 or higher)

2. **Download the project files**

3. **Install dependencies:**
```bash
npm install
```

4. **Start the server:**
```bash
node server.js
```

5. **Open your browser and go to:**
```
http://localhost:3000
```

## Network Access

### Local Network
Other devices on the same WiFi can connect using your computer's IP address:
```
http://YOUR_COMPUTER_IP:3000
```

### Internet Access (via ngrok)
1. Install ngrok from [ngrok.com](https://ngrok.com)
2. Run: `ngrok http 3000`
3. Share the provided ngrok URL

## Project Structure & MVC Architecture
This project follows the MVC (Model-View-Controller) design pattern to ensure clean separation of concerns:

 1. **Model (Data Layer)**

    - database.js: ( Database operations) Manages all data interactions. It handles the SQLite database schema, executes SQL queries, and manages message persistence.

 2. **View (Presentation Layer)**

    - index.html: (User interface) Defines the structure of the user interface.

    - style.css: (Styling) Handles the visual styling and responsive layout for mobile/desktop.

    - client.js: (Frontend logic) Manages frontend logic, DOM manipulation, and updates the user interface based on real-time events.

 3. **Controller (Logic Layer)**

    - server.js: (Main server) Acts as the central controller. It manages WebSocket connections (Socket.io), handles routing, and processes communication between the View (clients) and the Model (database).

    - security.js: (Security functions) A middleware helper that validates inputs and sanitizes data before it reaches the controller logic.



## Security
- SQL injection protection
- XSS prevention
- Input validation
- Image file validation
- Message size limits

## File Limits
- Username: 2-30 characters
- Text messages: Max 5000 characters
- Images: Max 1MB (JPEG, PNG, GIF, WebP)
