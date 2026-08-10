// Interactive SVG Concept Mind Map Engine
class MindMap {
    constructor(svgElementId) {
        this.svg = document.getElementById(svgElementId);
        this.g = this.svg.querySelector('g') || this.createMainGroup();
        this.data = null;
        this.nodes = [];
        this.links = [];
        
        // Viewport transform state
        this.scale = 1.0;
        this.panX = 100;
        this.panY = 150;
        this.isPanning = false;
        this.startX = 0;
        this.startY = 0;
        
        // Node dragging state
        this.draggedNode = null;
        this.dragOffset = { x: 0, y: 0 };
        
        this.setupViewportListeners();
    }

    createMainGroup() {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        this.svg.appendChild(g);
        return g;
    }

    // Parse text outline to hierarchical JSON
    parseText(text) {
        const lines = text.split('\n').filter(line => line.trim() !== '');
        if (lines.length === 0) return null;

        const root = { id: 'root', text: '', children: [], depth: 0, collapsed: false };
        const stack = [root];

        lines.forEach((line, index) => {
            // Find leading indentation level
            const leadingSpaces = line.search(/\S/);
            const cleanText = line.replace(/^\s*[-*+•]?\s*/, '').trim();

            const node = {
                id: `node_${index}`,
                text: cleanText,
                children: [],
                depth: 0,
                collapsed: false,
                x: 0,
                y: 0
            };

            if (index === 0) {
                root.text = cleanText;
                root.id = 'node_root';
                node.id = 'node_root';
                stack[0] = node;
                this.data = node;
                return;
            }

            // Determine parent by checking leading spaces level
            // We use stack length to determine parent depth
            let depth = Math.max(1, Math.floor(leadingSpaces / 2));
            node.depth = depth;

            while (stack.length > depth) {
                stack.pop();
            }

            const parent = stack[stack.length - 1];
            if (parent) {
                parent.children.push(node);
                stack.push(node);
            }
        });

        // Set default layout coordinates
        this.computeLayout(this.data);
        return this.data;
    }

    // Compute node coordinates recursively (Horizontal layout tree)
    computeLayout(rootNode) {
        if (!rootNode) return;

        const levelWidth = 240; // horizontal spacing between depths
        const nodeHeight = 65;  // vertical space reservation

        // Flat array of visible nodes to calculate Y offset
        let yCounter = 0;
        
        const traverseY = (node) => {
            if (node.children.length === 0 || node.collapsed) {
                node.y = yCounter * nodeHeight;
                yCounter++;
                return node.y;
            }

            // Parent Y is the average of children Y
            const childrenY = node.children.map(child => traverseY(child));
            const minY = childrenY[0];
            const maxY = childrenY[childrenY.length - 1];
            node.y = (minY + maxY) / 2;
            return node.y;
        };

        const traverseX = (node, depth = 0) => {
            node.x = depth * levelWidth;
            node.children.forEach(child => traverseX(child, depth + 1));
        };

        traverseX(rootNode);
        traverseY(rootNode);
        this.updateViewport();
    }

    render() {
        this.g.innerHTML = '';
        if (!this.data) return;

        this.nodes = [];
        this.links = [];
        
        // Gather active flat arrays
        const flatten = (node, parent = null) => {
            this.nodes.push({ node, parent });
            if (!node.collapsed) {
                node.children.forEach(child => flatten(child, node));
            }
        };
        flatten(this.data);

        // Render connectors (curved Bezier paths)
        this.nodes.forEach(({ node, parent }) => {
            if (parent) {
                const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                path.setAttribute('class', 'node-link');
                
                // Draw bezier line
                const startX = parent.x + 85;
                const startY = parent.y;
                const endX = node.x - 85;
                const endY = node.y;
                const controlX = (startX + endX) / 2;
                
                path.setAttribute('d', `M ${startX} ${startY} C ${controlX} ${startY}, ${controlX} ${endY}, ${endX} ${endY}`);
                path.setAttribute('id', `link_${parent.id}_${node.id}`);
                this.g.appendChild(path);
            }
        });

        // Render nodes (rounded cards)
        this.nodes.forEach(({ node }) => {
            const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            group.setAttribute('transform', `translate(${node.x}, ${node.y})`);
            group.setAttribute('class', `node-group ${node.id === 'node_root' ? 'root' : ''}`);
            group.style.cursor = 'pointer';

            // Card background (rounded rect)
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', '-85');
            rect.setAttribute('y', '-22');
            rect.setAttribute('width', '170');
            rect.setAttribute('height', '44');
            rect.setAttribute('rx', '10');
            rect.setAttribute('ry', '10');
            rect.setAttribute('fill', 'rgba(15, 14, 32, 0.9)');
            rect.setAttribute('stroke', node.collapsed ? 'var(--accent-amber)' : 'var(--primary)');
            rect.setAttribute('stroke-width', node.id === 'node_root' ? '3' : '1.5');
            rect.setAttribute('class', 'node-circle');
            
            // Text Label
            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('class', 'node-text');
            text.setAttribute('y', '4');
            text.setAttribute('text-anchor', 'middle');
            
            // Truncate text if too long
            let displayText = node.text;
            if (displayText.length > 20) {
                displayText = displayText.substring(0, 18) + '...';
            }
            text.textContent = displayText;

            // Expand/Collapse indicator if node has children
            if (node.children.length > 0) {
                const indicator = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                indicator.setAttribute('cx', '85');
                indicator.setAttribute('cy', '0');
                indicator.setAttribute('r', '6');
                indicator.setAttribute('fill', node.collapsed ? 'var(--accent-amber)' : 'var(--primary)');
                group.appendChild(indicator);
            }

            group.appendChild(rect);
            group.appendChild(text);

            // Drag listeners
            group.addEventListener('mousedown', (e) => {
                e.stopPropagation();
                if (e.button === 0) { // Left click drag node
                    this.draggedNode = node;
                    const coords = this.getRelativeMouseCoords(e);
                    this.dragOffset.x = coords.x - node.x;
                    this.dragOffset.y = coords.y - node.y;
                }
            });

            // Toggle collapse on double click or simple click on expansion indicator
            group.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                if (node.children.length > 0) {
                    node.collapsed = !node.collapsed;
                    this.computeLayout(this.data);
                    this.render();
                }
            });

            this.g.appendChild(group);
        });
    }

    // Viewport panning and zooming handlers
    setupViewportListeners() {
        // Pan canvas
        this.svg.addEventListener('mousedown', (e) => {
            if (e.button === 0 && !this.draggedNode) { // Left click pan
                this.isPanning = true;
                this.startX = e.clientX - this.panX;
                this.startY = e.clientY - this.panY;
                this.svg.style.cursor = 'grabbing';
            }
        });

        window.addEventListener('mousemove', (e) => {
            // Handle node drag
            if (this.draggedNode) {
                const coords = this.getRelativeMouseCoords(e);
                this.draggedNode.x = coords.x - this.dragOffset.x;
                this.draggedNode.y = coords.y - this.dragOffset.y;
                this.render();
                return;
            }

            // Handle workspace pan
            if (!this.isPanning) return;
            this.panX = e.clientX - this.startX;
            this.panY = e.clientY - this.startY;
            this.updateViewport();
        });

        window.addEventListener('mouseup', () => {
            this.isPanning = false;
            this.draggedNode = null;
            this.svg.style.cursor = 'grab';
        });

        // Zoom canvas
        this.svg.addEventListener('wheel', (e) => {
            e.preventDefault();
            const zoomIntensity = 0.1;
            const mouseCoords = this.getRelativeMouseCoords(e);
            
            const prevScale = this.scale;
            if (e.deltaY < 0) {
                this.scale += zoomIntensity;
            } else {
                this.scale -= zoomIntensity;
            }
            
            // Constrain zoom
            this.scale = Math.min(Math.max(0.4, this.scale), 2.5);

            // Zoom centered on cursor
            this.panX -= (mouseCoords.x) * (this.scale - prevScale);
            this.panY -= (mouseCoords.y) * (this.scale - prevScale);
            
            this.updateViewport();
        }, { passive: false });
    }

    // Update coordinates group transformation
    updateViewport() {
        this.g.setAttribute('transform', `translate(${this.panX}, ${this.panY}) scale(${this.scale})`);
    }

    // Convert screen coordinates to SVG viewport space
    getRelativeMouseCoords(e) {
        const rect = this.svg.getBoundingClientRect();
        const x = (e.clientX - rect.left - this.panX) / this.scale;
        const y = (e.clientY - rect.top - this.panY) / this.scale;
        return { x, y };
    }

    // Reset viewport coordinates centering the mindmap
    resetView() {
        this.scale = 0.85;
        const rect = this.svg.getBoundingClientRect();
        this.panX = rect.width / 4;
        this.panY = rect.height / 2;
        this.updateViewport();
    }
}

window.MindMap = MindMap;
