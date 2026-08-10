// AI Study Tutor Persona System and Gemini API Bridge

const PERSONAS = {
    socratic: {
        name: "Socratic Guide",
        emoji: "🧠",
        role: "Guided Learning",
        description: "Asks guiding questions instead of giving answers.",
        systemPrompt: "You are a Socratic tutor. Do NOT give direct answers to the student's questions. Instead, lead them to the answer by asking short, probing, thought-provoking questions. Help them break the problem down themselves. Keep your responses short and focus on one logical step at a time."
    },
    eli5: {
        name: "ELI5 Tutor",
        emoji: "🐣",
        role: "Simplification Specialist",
        description: "Explains complex ideas using childlike analogies.",
        systemPrompt: "You are a friendly teacher who explains things like the user is 5 years old. Use simple, everyday analogies, visual metaphors, and zero technical jargon. Make it highly engaging, enthusiastic, and simple."
    },
    cram: {
        name: "Exam Driller",
        emoji: "🔥",
        role: "Active Recall Quizzer",
        description: "Quizzes you continuously on any subject.",
        systemPrompt: "You are a strict, active-recall exam coach. Start by asking what topic the student wants to be quizzed on. Then, ask one multiple choice or short answer question at a time. After they reply, grade their answer immediately (correct/incorrect), provide a very brief explanation, and ask the next question. Keep them active!"
    },
    mapper: {
        name: "Concept Outline Mapper",
        emoji: "🗺️",
        role: "Mind Map Planner",
        description: "Turns topics into outlines ready for mind mapping.",
        systemPrompt: "You are a concept mapping specialist. When the student names a topic, break it down into a clean, hierarchical outline using bullet points and 2-space indentations, structured specifically for drawing a mind map. E.g.,\nTopic Name\n- Subtopic 1\n  - Detail 1.1\n- Subtopic 2\nProvide a brief intro, then the clean outline, so they can copy it."
    }
};

// Rich educational fallback responses for offline/no-key usage
const FALLBACK_DATABASE = {
    biology: {
        title: "Cellular Biology & Life Systems",
        socratic: "Ah, cellular biology! Let's think: what is the single basic unit that makes up all living organisms? If you look at a brick house, what is the 'brick' of a cat or a tree?",
        eli5: "Think of your body as a massive, bustling city. The cells are the tiny houses, and inside them are little machines (like power plants and delivery trucks) keeping everything running!",
        cram: "Let's test your biology knowledge! Question 1: What organelle is known as the powerhouse of the cell, generating chemical energy (ATP)? \n\nA) Nucleus\nB) Ribosome\nC) Mitochondria\nD) Lysosome\n\nWhat is your answer?",
        mapper: "Cellular Biology\n- Cell Types\n  - Prokaryotic\n    - No nucleus\n    - Bacteria\n  - Eukaryotic\n    - Has nucleus\n    - Plants and Animals\n- Key Organelles\n  - Nucleus\n    - DNA Storage\n  - Mitochondria\n    - ATP Energy Powerhouse\n  - Ribosome\n    - Protein Builder"
    },
    photosynthesis: {
        title: "Photosynthesis Process",
        socratic: "Plants make their own food using sunlight. But what are the ingredients? If a plant takes in carbon dioxide and water, what light source does it need to kickstart the reaction?",
        eli5: "Photosynthesis is plants cooking dinner! Sunlight is their stove, carbon dioxide from the air and water from the soil are their ingredients, and they bake delicious sugar to eat, releasing fresh oxygen for us to breathe!",
        cram: "Time for a photosynthesis drill! Question: Which green pigment inside chloroplasts captures light energy to start photosynthesis?\n\nA) Carotenoid\nB) Chlorophyll\nC) Hemoglobin\nD) Anthocyanin\n\nYour answer?",
        mapper: "Photosynthesis\n- Ingredients\n  - Sunlight\n  - Carbon Dioxide\n  - Water\n- Location\n  - Chloroplasts\n    - Chlorophyll pigment\n- Products\n  - Glucose (Sugar food)\n  - Oxygen (Released)"
    },
    calculus: {
        title: "Calculus & Derivatives",
        socratic: "Calculus deals with change. Imagine you are driving a car. Your speedometer shows your speed at one exact split second. How is it possible to measure speed (change in distance over time) in a single instant where time doesn't pass?",
        eli5: "Imagine drawing a curve on paper. Zoom in really, really close, closer than a microscope. Does the curve start to look like a straight, flat line? Calculus is the math of zooming in so close that curves become simple straight lines!",
        cram: "Calculus speed drill! Question: What is the derivative of the function f(x) = 3x^2 + 5x with respect to x?\n\nA) 3x + 5\nB) 6x + 5\nC) 6x^2\nD) 5x\n\nSubmit your answer choice.",
        mapper: "Calculus\n- Differential Calculus\n  - Derivatives\n    - Rate of change\n    - Slope of tangent line\n- Integral Calculus\n  - Integrals\n    - Accumulation\n    - Area under curve\n- Fundamental Theorem\n  - Links derivatives and integrals"
    },
    math: {
        title: "Mathematics & Problem Solving",
        socratic: "Math is about finding relationships. If you double the length of each side of a square, what happens to the total area inside? Does it double, or something else? Can you draw it in your head?",
        eli5: "Math is just a toolbox of puzzle games! Numbers are like building blocks, and rules (like addition or fractions) are the instructions to build cool shapes and solve riddles.",
        cram: "Math active quiz! Question: If a triangle has sides of length 3 and 4, and the angle between them is 90 degrees, what is the length of the third side (hypotenuse)?\n\nWhat is your answer?",
        mapper: "Mathematics\n- Algebra\n  - Solving for variables\n- Geometry\n  - Shapes and angles\n- Calculus\n  - Study of continuous change\n- Statistics\n  - Analyzing data patterns"
    },
    algorithm: {
        title: "Algorithms & Search Methods",
        socratic: "Imagine looking up a word in a printed dictionary. You don't look page-by-page from the start, do you? Why? What strategy do you use when you open to the middle?",
        eli5: "An algorithm is just a kitchen recipe! To bake a cake (or sort a list of numbers), you follow step-by-step instructions. Some recipes are super fast, and others take all day.",
        cram: "Algorithms drill! Question: What is the average time complexity of finding an item in a sorted array using Binary Search?\n\nA) O(1)\nB) O(N)\nC) O(log N)\nD) O(N^2)\n\nProvide your option.",
        mapper: "Algorithms\n- Sorting Algorithms\n  - Bubble Sort\n  - Quick Sort\n  - Merge Sort\n- Search Algorithms\n  - Linear Search\n  - Binary Search\n    - Requires sorted list\n- Complexity\n  - Time Complexity (Big O)\n  - Space Complexity"
    },
    history: {
        title: "World History & Revolutions",
        socratic: "History repeats itself because human nature doesn't change. When a group of people feels completely ignored by their wealthy leaders, what usually happens? Can you think of a revolution sparked by high taxes and starvation?",
        eli5: "History is a massive, ongoing storybook filled with kings, castles, voyages, and arguments. It is the story of how our grandparents and their grandparents built the world we live in today!",
        cram: "History challenge! Question: In what year did the French Revolution officially begin with the Storming of the Bastille?\n\nA) 1492\nB) 1776\nC) 1789\nD) 1914\n\nYour answer?",
        mapper: "World History\n- Ancient Eras\n  - Rome\n  - Egypt\n- Major Revolutions\n  - American Revolution (1776)\n  - French Revolution (1789)\n    - Rise of Napoleon\n- Modern World Wars\n  - WWI (1914-1918)\n  - WWII (1939-1945)"
    }
};

class StudyAIService {
    constructor() {
        this.apiKey = localStorage.getItem("aura_study_gemini_key") || "";
        this.chatHistory = [];
    }

    setApiKey(key) {
        this.apiKey = key;
        localStorage.setItem("aura_study_gemini_key", key);
    }

    hasApiKey() {
        return this.apiKey && this.apiKey.trim() !== "";
    }

    clearHistory() {
        this.chatHistory = [];
    }

    // Main response query
    async getResponse(message, personaKey = 'socratic') {
        const persona = PERSONAS[personaKey];
        
        // Push user message to context history
        this.chatHistory.push({ role: "user", text: message });
        
        if (this.hasApiKey()) {
            return await this.fetchGeminiResponse(message, persona);
        } else {
            // Emulate AI using Mock Fallback database
            return this.getMockResponse(message, personaKey);
        }
    }

    // Call live Google Gemini API
    async fetchGeminiResponse(currentMessage, persona) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${this.apiKey}`;
        
        // Map history to Gemini API format
        const contents = this.chatHistory.map(chat => ({
            role: chat.role === "user" ? "user" : "model",
            parts: [{ text: chat.text }]
        }));

        const requestBody = {
            contents: contents,
            systemInstruction: {
                parts: [{ text: persona.systemPrompt }]
            },
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 800
            }
        };

        try {
            const response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error?.message || "Failed API request");
            }

            const data = await response.json();
            const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I couldn't process that.";
            
            // Save model response to history
            this.chatHistory.push({ role: "model", text: textResponse });
            return textResponse;

        } catch (error) {
            console.error("Gemini API Error:", error);
            return `⚠️ **API Connection Error**: ${error.message}. \n\n*Please verify your Gemini API key in the Settings modal, or remove it to use the local smart fallback mode.*`;
        }
    }

    // Rule-based interactive responder for offline/no-key experience
    getMockResponse(message, personaKey) {
        const query = message.toLowerCase();
        let topicKey = null;

        // Simple keyword parser
        if (query.includes("cell") || query.includes("bio") || query.includes("mitochondria") || query.includes("organelle")) {
            topicKey = "biology";
        } else if (query.includes("photo") || query.includes("plant") || query.includes("chlorophyll")) {
            topicKey = "photosynthesis";
        } else if (query.includes("calc") || query.includes("deriv") || query.includes("limit") || query.includes("integ")) {
            topicKey = "calculus";
        } else if (query.includes("math") || query.includes("algebra") || query.includes("geometry") || query.includes("triangle")) {
            topicKey = "math";
        } else if (query.includes("algo") || query.includes("search") || query.includes("sort") || query.includes("complexity")) {
            topicKey = "algorithm";
        } else if (query.includes("histor") || query.includes("revol") || query.includes("french") || query.includes("war")) {
            topicKey = "history";
        }

        let reply = "";
        const personaName = PERSONAS[personaKey].name;

        if (topicKey && FALLBACK_DATABASE[topicKey]) {
            reply = FALLBACK_DATABASE[topicKey][personaKey];
        } else {
            // General generic response structures based on persona voice
            if (personaKey === 'socratic') {
                reply = `Let's break down your question about **"${message}"**. If you look at this problem, what is the core variable or primary piece of evidence you're working with? What do you think would happen if we changed that one element?`;
            } else if (personaKey === 'eli5') {
                reply = `Oh, let's explore **"${message}"**! Imagine it's like a massive puzzle in a toy box. Some pieces fit together instantly, and others require special instructions. Basically, it works like a team of ants sorting leaves: each ant does one tiny job, and together they build a giant fortress!`;
            } else if (personaKey === 'cram') {
                reply = `Excellent subject! Let's drill you on **"${message}"**. Here is your question: What is the main, fundamental concept that underlies "${message}"? \n\nA) The structure of inputs\nB) The governing laws of its environment\nC) The speed of conversion\nD) The historical design origin\n\nWhat is your guess? (A, B, C, or D)`;
            } else if (personaKey === 'mapper') {
                reply = `${message}\n- Introduction\n  - Core definition\n  - Primary purpose\n- Main Categories\n  - Category A\n    - Details A1\n  - Category B\n    - Details B1\n- Common Applications\n  - Real-world case`;
            }
        }

        // Add friendly helper badge to guide user
        const helperText = `\n\n*(Responding in **${personaName}** fallback mode. To get unrestricted, dynamic responses, add your Gemini API Key in the top-right Settings cog!)*`;
        
        const finalReply = reply + helperText;
        this.chatHistory.push({ role: "model", text: finalReply });
        
        return new Promise(resolve => {
            // Simulate natural human typing delay
            setTimeout(() => {
                resolve(finalReply);
            }, 800);
        });
    }
}

const aiService = new StudyAIService();
window.aiService = aiService;
window.PERSONAS = PERSONAS;
