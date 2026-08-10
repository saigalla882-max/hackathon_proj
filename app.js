// Aura Study Companion - Core Application Controller

// Helper: Parse markdown-like syntax for chat bubbles
function parseMarkdown(text) {
    let html = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    
    // Code blocks: ```code```
    html = html.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
    // Inline code: `code`
    html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    // Bold: **text**
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // Italic: *text*
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    // Bullet lists
    html = html.replace(/^\s*[-*•]\s+(.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
    
    // Convert double linebreaks to spacing
    html = html.split('\n').map(line => {
        if (line.startsWith('<pre>') || line.startsWith('</pre>') || line.startsWith('<code>') || line.startsWith('</code>') || line.startsWith('<ul>') || line.startsWith('</ul>') || line.startsWith('<li>')) {
            return line;
        }
        return line + '<br>';
    }).join('\n');

    return html;
}

class AppController {
    constructor() {
        this.state = {
            tasks: [],
            decks: [],
            notes: [],
            activeNoteId: null,
            activeDeckId: null,
            currentCardIndex: 0,
            activeTab: 'dashboard',
            streak: 3,
            focusMinutes: 45,
            
            // Pomodoro state
            timer: {
                minutes: 25,
                seconds: 0,
                totalSeconds: 25 * 60,
                timeLeft: 25 * 60,
                mode: 'study', // study, shortBreak, longBreak
                state: 'idle', // idle, running, paused
                intervalId: null
            },
            
            // Audio states
            audio: {
                binaural: { volume: 0.4, active: false },
                rain: { volume: 0.5, active: false },
                brown: { volume: 0.3, active: false },
                white: { volume: 0.2, active: false }
            },
            
            // Selected AI persona
            activePersona: 'socratic'
        };
        
        this.mindmap = null;
    }

    init() {
        this.loadLocalStorage();
        this.setupTabRouting();
        this.setupTasks();
        this.setupAIBuddy();
        this.setupFocusHub();
        this.setupFlashcards();
        this.setupNotes();
        this.setupSettings();
        
        // Render initial view elements
        this.renderDashboardStats();
        this.renderTasks();
        this.renderDecks();
        this.renderNotes();
        
        // Auto-select first items if available
        if (this.state.notes.length > 0) {
            this.selectNote(this.state.notes[0].id);
        }
        if (this.state.decks.length > 0) {
            this.selectDeck(this.state.decks[0].id);
        }
        
        // Initialize MindMap view engine on SVG
        this.mindmap = new MindMap('mindmap-svg');
        const defaultOutline = "Quantum Physics\n- Quantum Mechanics\n  - Wave-Particle Duality\n  - Superposition\n  - Entanglement\n- Applications\n  - Quantum Computing\n  - Cryptography\n  - Lasers";
        document.getElementById('mindmap-input').value = defaultOutline;
        this.mindmap.parseText(defaultOutline);
        this.mindmap.render();
        this.mindmap.resetView();
    }

    // --- State Persistence ---
    loadLocalStorage() {
        const savedTasks = localStorage.getItem('aura_study_tasks');
        const savedDecks = localStorage.getItem('aura_study_decks');
        const savedNotes = localStorage.getItem('aura_study_notes');
        const savedStreak = localStorage.getItem('aura_study_streak');
        const savedHours = localStorage.getItem('aura_study_hours');
        
        if (savedTasks) this.state.tasks = JSON.parse(savedTasks);
        else this.state.tasks = [
            { id: 't1', text: 'Study cellular respiration notes', completed: false },
            { id: 't2', text: 'Generate 10 physics flashcards', completed: false },
            { id: 't3', text: 'Complete a 25-minute study sprint', completed: true }
        ];

        if (savedDecks) this.state.decks = JSON.parse(savedDecks);
        else this.state.decks = [
            {
                id: 'd1',
                name: 'Biology: Cell Structure',
                cards: [
                    { front: 'What is the powerhouse of the cell?', back: 'The Mitochondria. It converts chemical energy (glucose) into ATP molecules.' },
                    { front: 'What organelle contains the DNA in eukaryotic cells?', back: 'The Nucleus.' },
                    { front: 'Which organelles are responsible for protein synthesis?', back: 'Ribosomes.' }
                ]
            },
            {
                id: 'd2',
                name: 'CS: Big O Notation',
                cards: [
                    { front: 'What is the time complexity of Binary Search?', back: 'O(log N). Because the search space is divided in half at each step.' },
                    { front: 'What is the worst-case space complexity of QuickSort?', back: 'O(N) recursion stack space, though average is O(log N).' }
                ]
            }
        ];

        if (savedNotes) this.state.notes = JSON.parse(savedNotes);
        else this.state.notes = [
            { id: 'n1', title: 'Calculus: Derivatives', content: 'Derivative Rules:\n- Power Rule: d/dx(x^n) = n * x^(n-1)\n- Product Rule: d/dx(u*v) = u\'v + uv\'\n- Chain Rule: d/dx(f(g(x))) = f\'(g(x)) * g\'(x)\n\nGraph slopes represent instantaneous rates of change.', date: 'Aug 10, 2026' },
            { id: 'n2', title: 'Photosynthesis Overview', content: 'Photosynthesis takes place inside chloroplasts.\nLight reactions: Capture sunlight to make ATP and NADPH.\nCalvin cycle: Carbon fixation using ATP and NADPH to create Glucose (C6H12O6).', date: 'Aug 09, 2026' }
        ];

        if (savedStreak) this.state.streak = parseInt(savedStreak, 10);
        if (savedHours) this.state.focusMinutes = parseInt(savedHours, 10);
    }

    saveTasks() { localStorage.setItem('aura_study_tasks', JSON.stringify(this.state.tasks)); }
    saveDecks() { localStorage.setItem('aura_study_decks', JSON.stringify(this.state.decks)); }
    saveNotes() { localStorage.setItem('aura_study_notes', JSON.stringify(this.state.notes)); }
    saveStats() {
        localStorage.setItem('aura_study_streak', this.state.streak);
        localStorage.setItem('aura_study_hours', this.state.focusMinutes);
    }

    // --- Tab Switching ---
    setupTabRouting() {
        const tabs = document.querySelectorAll('.nav-tab');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetView = tab.getAttribute('data-tab');
                this.switchTab(targetView);
            });
        });
    }

    switchTab(tabKey) {
        this.state.activeTab = tabKey;
        
        // Update nav tabs
        document.querySelectorAll('.nav-tab').forEach(btn => {
            btn.classList.remove('active');
            if (btn.getAttribute('data-tab') === tabKey) {
                btn.classList.add('active');
            }
        });

        // Update content views
        document.querySelectorAll('.content-view').forEach(view => {
            view.classList.remove('active');
            if (view.id === `${tabKey}-view`) {
                view.classList.add('active');
            }
        });

        // Specific tab entry hooks
        if (tabKey === 'mindmap' && this.mindmap) {
            setTimeout(() => this.mindmap.resetView(), 100);
        }
        this.renderDashboardStats();
    }

    // --- Dashboard UI ---
    renderDashboardStats() {
        document.getElementById('dash-streak').textContent = `${this.state.streak} Days`;
        document.getElementById('dash-hours').textContent = `${(this.state.focusMinutes / 60).toFixed(1)} hrs`;
        const completedTasksCount = this.state.tasks.filter(t => t.completed).length;
        document.getElementById('dash-tasks').textContent = `${completedTasksCount}/${this.state.tasks.length}`;
        
        // Greet based on local time
        const hour = new Date().getHours();
        let greeting = "Good evening";
        if (hour < 12) greeting = "Good morning";
        else if (hour < 18) greeting = "Good afternoon";
        document.getElementById('dash-greeting').textContent = `${greeting}, Scholar!`;
    }

    // --- Task Planner Widget ---
    setupTasks() {
        const addBtn = document.getElementById('add-task-btn');
        const input = document.getElementById('task-input');

        const handleAddTask = () => {
            const text = input.value.trim();
            if (text === "") return;
            
            const newTask = {
                id: 'task_' + Date.now(),
                text: text,
                completed: false
            };
            
            this.state.tasks.push(newTask);
            this.saveTasks();
            this.renderTasks();
            this.renderDashboardStats();
            input.value = "";
        };

        addBtn.addEventListener('click', handleAddTask);
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleAddTask();
        });
    }

    renderTasks() {
        const list = document.getElementById('tasks-list');
        list.innerHTML = "";

        if (this.state.tasks.length === 0) {
            list.innerHTML = `<p style="text-align: center; color: var(--text-muted); font-size: 0.85rem; padding: 1rem;">No tasks planned for today. Click above to add one!</p>`;
            return;
        }

        this.state.tasks.forEach(task => {
            const item = document.createElement('div');
            item.className = `task-item ${task.completed ? 'completed' : ''}`;
            
            item.innerHTML = `
                <div class="task-item-left">
                    <div class="task-checkbox" onclick="app.toggleTask('${task.id}')">
                        <i class="fas fa-check"></i>
                    </div>
                    <span class="task-title">${task.text}</span>
                </div>
                <button class="task-delete-btn" onclick="app.deleteTask('${task.id}')">
                    <i class="fas fa-trash-alt"></i>
                </button>
            `;
            list.appendChild(item);
        });
    }

    toggleTask(taskId) {
        const task = this.state.tasks.find(t => t.id === taskId);
        if (task) {
            task.completed = !task.completed;
            this.saveTasks();
            this.renderTasks();
            this.renderDashboardStats();
        }
    }

    deleteTask(taskId) {
        this.state.tasks = this.state.tasks.filter(t => t.id !== taskId);
        this.saveTasks();
        this.renderTasks();
        this.renderDashboardStats();
    }

    // --- AI Chat Buddy ---
    setupAIBuddy() {
        const sendBtn = document.getElementById('chat-send-btn');
        const input = document.getElementById('chat-input');
        const personaCards = document.querySelectorAll('.persona-card');
        
        personaCards.forEach(card => {
            card.addEventListener('click', () => {
                personaCards.forEach(c => c.classList.remove('active'));
                card.classList.add('active');
                this.state.activePersona = card.getAttribute('data-persona');
                
                // Clear and write welcome message
                this.resetChat();
            });
        });

        const handleSend = async () => {
            const text = input.value.trim();
            if (text === "") return;

            // Render User bubble
            this.appendChatMessage(text, 'user');
            input.value = "";

            // Show typing indicator
            this.showTypingIndicator(true);

            // Fetch Response
            const aiResponse = await window.aiService.getResponse(text, this.state.activePersona);
            
            // Hide typing indicator
            this.showTypingIndicator(false);
            
            // Render Assistant bubble
            this.appendChatMessage(aiResponse, 'assistant');
        };

        sendBtn.addEventListener('click', handleSend);
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleSend();
        });

        // Initialize Chat
        this.resetChat();
    }

    resetChat() {
        const messagesContainer = document.getElementById('chat-messages');
        messagesContainer.innerHTML = "";
        window.aiService.clearHistory();

        const persona = window.PERSONAS[this.state.activePersona];
        const introText = `Hello! I am your **${persona.name}** study partner. \n\n*${persona.description}* \n\nWhat are we studying together today?`;
        
        this.appendChatMessage(introText, 'assistant');
    }

    appendChatMessage(text, role) {
        const container = document.getElementById('chat-messages');
        const bubble = document.createElement('div');
        bubble.className = `chat-bubble ${role}`;
        bubble.innerHTML = parseMarkdown(text);
        
        container.appendChild(bubble);
        container.scrollTop = container.scrollHeight;
    }

    showTypingIndicator(show) {
        const container = document.getElementById('chat-messages');
        let indicator = document.getElementById('chat-typing');

        if (show) {
            if (indicator) return; // already exists
            indicator = document.createElement('div');
            indicator.id = 'chat-typing';
            indicator.className = 'chat-bubble assistant';
            indicator.innerHTML = `
                <div class="typing-indicator">
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                </div>
            `;
            container.appendChild(indicator);
            container.scrollTop = container.scrollHeight;
        } else {
            if (indicator) indicator.remove();
        }
    }

    // --- Pomodoro and Audio Hub ---
    setupFocusHub() {
        // Mode Tabs
        const timerTabs = document.querySelectorAll('.timer-tab');
        timerTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                timerTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                
                const mode = tab.getAttribute('data-mode');
                this.setTimerMode(mode);
            });
        });

        // Timer action triggers
        document.getElementById('timer-start').addEventListener('click', () => this.startTimer());
        document.getElementById('timer-pause').addEventListener('click', () => this.pauseTimer());
        document.getElementById('timer-reset').addEventListener('click', () => this.resetTimer());

        // Audio controls
        const soundCards = document.querySelectorAll('.sound-card');
        soundCards.forEach(card => {
            const type = card.getAttribute('data-sound');
            const slider = card.querySelector('.volume-slider');

            // Play/Pause audio click
            card.addEventListener('click', (e) => {
                if (e.target.classList.contains('volume-slider')) return; // ignore slider click
                
                card.classList.toggle('active');
                const isActive = card.classList.contains('active');
                this.state.audio[type].active = isActive;

                if (isActive) {
                    window.audioEngine.startSound(type, this.state.audio[type].volume);
                } else {
                    window.audioEngine.stopSound(type);
                }
            });

            // Adjust sound volume slide
            slider.addEventListener('input', (e) => {
                const vol = parseFloat(e.target.value);
                this.state.audio[type].volume = vol;
                window.audioEngine.setVolume(type, vol);
            });
        });
    }

    setTimerMode(mode) {
        this.pauseTimer();
        this.state.timer.mode = mode;

        let minutes = 25;
        if (mode === 'shortBreak') minutes = 5;
        else if (mode === 'longBreak') minutes = 15;

        this.state.timer.minutes = minutes;
        this.state.timer.seconds = 0;
        this.state.timer.totalSeconds = minutes * 60;
        this.state.timer.timeLeft = minutes * 60;
        this.state.timer.state = 'idle';

        this.updateTimerDisplay();
    }

    updateTimerDisplay() {
        const m = Math.floor(this.state.timer.timeLeft / 60);
        const s = this.state.timer.timeLeft % 60;
        
        document.getElementById('timer-time').textContent = 
            `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

        // Compute SVG circle radial ring offsets (Radius 130, Circumference 816.8)
        const circumference = 2 * Math.PI * 130;
        const progress = (this.state.timer.totalSeconds - this.state.timer.timeLeft) / this.state.timer.totalSeconds;
        const offset = circumference * (1 - progress);
        
        document.getElementById('timer-ring').style.strokeDashoffset = offset;
    }

    startTimer() {
        if (this.state.timer.state === 'running') return;

        this.state.timer.state = 'running';
        document.getElementById('timer-start').style.display = 'none';
        document.getElementById('timer-pause').style.display = 'inline-block';

        this.state.timer.intervalId = setInterval(() => {
            this.state.timer.timeLeft--;
            this.updateTimerDisplay();

            if (this.state.timer.timeLeft <= 0) {
                this.timerSessionComplete();
            }
        }, 1000);
    }

    pauseTimer() {
        if (this.state.timer.state !== 'running') return;
        
        clearInterval(this.state.timer.intervalId);
        this.state.timer.state = 'paused';
        
        document.getElementById('timer-start').style.display = 'inline-block';
        document.getElementById('timer-pause').style.display = 'none';
    }

    resetTimer() {
        this.setTimerMode(this.state.timer.mode);
    }

    timerSessionComplete() {
        this.pauseTimer();
        
        // Trigger focus complete alert
        alert(`🔔 Focus block finished! Time for a well-deserved break.`);
        
        if (this.state.timer.mode === 'study') {
            this.state.focusMinutes += 25;
            this.saveStats();
        }
        
        // Automatic toggle suggestion
        if (this.state.timer.mode === 'study') {
            this.setTimerMode('shortBreak');
        } else {
            this.setTimerMode('study');
        }
        this.renderDashboardStats();
    }

    // --- Flashcard Arena ---
    setupFlashcards() {
        const cardContainer = document.getElementById('card-wrapper');
        cardContainer.addEventListener('click', () => {
            cardContainer.classList.toggle('flipped');
        });

        // Deck creator triggers
        document.getElementById('add-deck-btn').addEventListener('click', () => {
            const name = prompt("Enter a name for your new Flashcard Deck:");
            if (name && name.trim() !== "") {
                const newDeck = {
                    id: 'deck_' + Date.now(),
                    name: name.trim(),
                    cards: []
                };
                this.state.decks.push(newDeck);
                this.saveDecks();
                this.renderDecks();
                this.selectDeck(newDeck.id);
            }
        });

        // AI Card generator trigger
        document.getElementById('ai-gen-cards-btn').addEventListener('click', async () => {
            const activeDeck = this.state.decks.find(d => d.id === this.state.activeDeckId);
            if (!activeDeck) {
                alert("Please create or select a deck first!");
                return;
            }

            const activeNote = this.state.notes.find(n => n.id === this.state.activeNoteId);
            const notesText = activeNote ? activeNote.content : "";
            
            const promptText = `Please generate 4 front/back flashcards for the topic based on this note content:\n"${notesText}". Please output only a structured format like 'Q: [question] A: [answer]' per card line.`;
            
            document.getElementById('ai-gen-cards-btn').disabled = true;
            document.getElementById('ai-gen-cards-btn').innerHTML = `<i class="fas fa-spinner fa-spin"></i> Generating...`;

            let generatedPairs = [];
            
            if (window.aiService.hasApiKey()) {
                try {
                    // Call real Gemini API for generating QA pairs
                    const rawOutput = await window.aiService.getResponse(promptText, 'mapper');
                    const lines = rawOutput.split('\n');
                    let currentCard = {};
                    
                    lines.forEach(line => {
                        if (line.includes('Q:') || line.includes('Question:')) {
                            currentCard.front = line.replace(/^(Q:|Question:)\s*/i, '').trim();
                        } else if (line.includes('A:') || line.includes('Answer:')) {
                            currentCard.back = line.replace(/^(A:|Answer:)\s*/i, '').trim();
                            if (currentCard.front) {
                                generatedPairs.push(currentCard);
                                currentCard = {};
                            }
                        }
                    });
                } catch(e) {
                    console.error("Flashcard generation failed, using fallback.", e);
                }
            }
            
            // Fallback generation if no key or API failed
            if (generatedPairs.length === 0) {
                const textSrc = notesText || "Mitochondria - Powerhouse of the cell generating ATP energy. Ribosome - Cell organelle synthesizing proteins. Chloroplast - Pigment filled organelle capturing sunlight.";
                const splitLines = textSrc.split('\n');
                splitLines.forEach(line => {
                    if (line.includes(':')) {
                        const pts = line.split(':');
                        generatedPairs.push({ front: `What is ${pts[0].trim()}?`, back: pts[1].trim() });
                    } else if (line.includes(' - ')) {
                        const pts = line.split(' - ');
                        generatedPairs.push({ front: `What is the function of ${pts[0].trim()}?`, back: pts[1].trim() });
                    }
                });
            }

            // Fallback to generic cards if parsing matches nothing
            if (generatedPairs.length === 0) {
                generatedPairs = [
                    { front: "What is active recall?", back: "A learning practice where you test your memory instead of just rereading." },
                    { front: "What is spaced repetition?", back: "Reviewing material at increasing intervals to improve long-term memory." }
                ];
            }

            activeDeck.cards.push(...generatedPairs);
            this.saveDecks();
            this.renderDecks();
            this.selectDeck(activeDeck.id);

            document.getElementById('ai-gen-cards-btn').disabled = false;
            document.getElementById('ai-gen-cards-btn').innerHTML = `<i class="fas fa-magic"></i> AI Generate from Active Note`;
            
            alert(`🎉 Generated ${generatedPairs.length} new study flashcards successfully!`);
        });

        // Flashcard score actions
        document.getElementById('card-again').addEventListener('click', () => {
            // Push card to the back of the deck to repeat later
            const deck = this.state.decks.find(d => d.id === this.state.activeDeckId);
            if (deck && deck.cards.length > 0) {
                const currentCard = deck.cards[this.state.currentCardIndex];
                deck.cards.splice(this.state.currentCardIndex, 1);
                deck.cards.push(currentCard); // push to end
                this.showCard(this.state.currentCardIndex);
            }
        });

        document.getElementById('card-easy').addEventListener('click', () => {
            const deck = this.state.decks.find(d => d.id === this.state.activeDeckId);
            if (deck && deck.cards.length > 0) {
                this.state.currentCardIndex = (this.state.currentCardIndex + 1) % deck.cards.length;
                this.showCard(this.state.currentCardIndex);
            }
        });
    }

    renderDecks() {
        const list = document.getElementById('deck-list');
        list.innerHTML = "";

        this.state.decks.forEach(deck => {
            const item = document.createElement('div');
            item.className = `deck-item ${deck.id === this.state.activeDeckId ? 'active' : ''}`;
            item.onclick = () => this.selectDeck(deck.id);

            item.innerHTML = `
                <div class="deck-info">
                    <h4>${deck.name}</h4>
                    <p>${deck.cards.length} cards</p>
                </div>
                <button class="task-delete-btn" onclick="event.stopPropagation(); app.deleteDeck('${deck.id}')">
                    <i class="fas fa-trash-alt"></i>
                </button>
            `;
            list.appendChild(item);
        });
    }

    selectDeck(deckId) {
        this.state.activeDeckId = deckId;
        this.state.currentCardIndex = 0;
        this.renderDecks();
        this.showCard(0);
    }

    deleteDeck(deckId) {
        this.state.decks = this.state.decks.filter(d => d.id !== deckId);
        this.saveDecks();
        this.renderDecks();
        if (this.state.decks.length > 0) {
            this.selectDeck(this.state.decks[0].id);
        } else {
            this.state.activeDeckId = null;
            this.showCard(0);
        }
    }

    showCard(index) {
        const wrapper = document.getElementById('card-wrapper');
        wrapper.classList.remove('flipped');
        
        const frontText = document.getElementById('card-front-text');
        const backText = document.getElementById('card-back-text');
        const countIndicator = document.getElementById('card-count-indicator');
        
        const deck = this.state.decks.find(d => d.id === this.state.activeDeckId);
        if (!deck || deck.cards.length === 0) {
            frontText.textContent = "No Cards Available";
            backText.textContent = "Please generate cards or click '+' to build a new deck!";
            countIndicator.textContent = "0/0";
            return;
        }

        const card = deck.cards[index];
        frontText.textContent = card.front;
        backText.textContent = card.back;
        countIndicator.textContent = `${index + 1}/${deck.cards.length}`;
    }

    // --- Notes Planner ---
    setupNotes() {
        const createBtn = document.getElementById('create-note-btn');
        const titleInput = document.getElementById('note-title-input');
        const bodyTextarea = document.getElementById('note-body-textarea');

        createBtn.addEventListener('click', () => {
            const newNote = {
                id: 'note_' + Date.now(),
                title: 'Untitled Note',
                content: 'Write details here...',
                date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            };
            this.state.notes.unshift(newNote);
            this.saveNotes();
            this.renderNotes();
            this.selectNote(newNote.id);
        });

        // Real-time title editing
        titleInput.addEventListener('input', (e) => {
            const activeNote = this.state.notes.find(n => n.id === this.state.activeNoteId);
            if (activeNote) {
                activeNote.title = e.target.value;
                this.saveNotes();
                
                // Keep list aligned without reloading cursor focus
                const item = document.querySelector(`.note-item[data-id="${activeNote.id}"] h4`);
                if (item) item.textContent = e.target.value;
            }
        });

        // Real-time notes body updates
        bodyTextarea.addEventListener('input', (e) => {
            const activeNote = this.state.notes.find(n => n.id === this.state.activeNoteId);
            if (activeNote) {
                activeNote.content = e.target.value;
                this.saveNotes();
            }
        });

        // AI Tools Sidebars
        document.getElementById('note-ai-summarize').addEventListener('click', () => this.runNotesAI('summarize'));
        document.getElementById('note-ai-explain').addEventListener('click', () => this.runNotesAI('explain'));
        document.getElementById('note-ai-outline').addEventListener('click', () => this.runNotesAI('outline'));
    }

    renderNotes() {
        const list = document.getElementById('notes-list');
        list.innerHTML = "";

        this.state.notes.forEach(note => {
            const item = document.createElement('div');
            item.className = `note-item ${note.id === this.state.activeNoteId ? 'active' : ''}`;
            item.setAttribute('data-id', note.id);
            item.onclick = () => this.selectNote(note.id);

            item.innerHTML = `
                <h4>${note.title}</h4>
                <p>${note.date}</p>
            `;
            list.appendChild(item);
        });
    }

    selectNote(noteId) {
        this.state.activeNoteId = noteId;
        this.renderNotes();

        const activeNote = this.state.notes.find(n => n.id === noteId);
        if (activeNote) {
            document.getElementById('note-title-input').value = activeNote.title;
            document.getElementById('note-body-textarea').value = activeNote.content;
        }
    }

    async runNotesAI(type) {
        const activeNote = this.state.notes.find(n => n.id === this.state.activeNoteId);
        if (!activeNote) return;

        const originalText = activeNote.content;
        let promptText = "";

        if (type === 'summarize') promptText = `Provide a short, 3-bullet-point summary of this study material:\n"${originalText}"`;
        else if (type === 'explain') promptText = `Explain this topic in detail with a logical breakdown and analogy:\n"${originalText}"`;
        else if (type === 'outline') promptText = `Convert this text into an outline ready for concept mind mapping:\n"${originalText}"`;

        const statusArea = document.getElementById('notes-ai-status');
        statusArea.innerHTML = `<span style="color: var(--accent-cyan)"><i class="fas fa-spinner fa-spin"></i> AI working...</span>`;

        let result = "";
        
        if (window.aiService.hasApiKey()) {
            try {
                result = await window.aiService.getResponse(promptText, 'socratic');
            } catch(e) {
                console.error("AI tools failed, using fallback.", e);
            }
        }
        
        // Fallback response generator if no key is set
        if (!result) {
            await new Promise(r => setTimeout(r, 600)); // typing delay
            if (type === 'summarize') {
                result = `### AI Summary:\n- Main focus: ${activeNote.title}\n- Core concept centers on differential rates of integration.\n- Key formulas require active review.`;
            } else if (type === 'explain') {
                result = `### AI Deep Explanation:\n\nImagine this topic as a tree. The roots are the basic definitions of **${activeNote.title}**, the trunk is the core structure, and the leaves are the specific facts. To master it, start from the trunk first!`;
            } else if (type === 'outline') {
                result = `${activeNote.title}\n- Key Concept 1\n  - Supporting detail 1.1\n- Key Concept 2\n  - Supporting detail 2.1`;
            }
        }

        statusArea.innerHTML = "";
        
        // Append response to the bottom of the active note text
        const textarea = document.getElementById('note-body-textarea');
        textarea.value = textarea.value + `\n\n--- \n${result}`;
        
        // Sync state
        activeNote.content = textarea.value;
        this.saveNotes();
        
        alert(`✏️ AI output appended to the note successfully!`);
    }

    // --- Settings Modal Panels ---
    setupSettings() {
        const modal = document.getElementById('settings-modal');
        const openBtn = document.getElementById('settings-btn');
        const closeBtn = document.getElementById('settings-close');
        const saveBtn = document.getElementById('save-settings-btn');
        const apiKeyInput = document.getElementById('api-key-input');

        openBtn.addEventListener('click', () => {
            apiKeyInput.value = window.aiService.apiKey;
            modal.classList.add('active');
        });

        closeBtn.addEventListener('click', () => {
            modal.classList.remove('active');
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove('active');
        });

        saveBtn.addEventListener('click', () => {
            window.aiService.setApiKey(apiKeyInput.value.trim());
            modal.classList.remove('active');
            alert("🔑 Gemini API Settings saved successfully!");
            this.resetChat(); // refresh tutor to new credentials
        });
    }
}

// Instantiate globally
window.addEventListener('DOMContentLoaded', () => {
    const app = new AppController();
    window.app = app;
    app.init();
});
