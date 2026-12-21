// Project startup adapter for Cocos Creator 3.8.8's firstScreen interface.
// Draw a local poster once. LoadingScreen takes over with the same scene artwork.
// https://docs.cocos.com/creator/3.8/manual/en/editor/publish/custom-project-build-template.html
function start(alpha, antialias, useWebgl2) {
    if (useWebgl2 !== 'true') {
        return Promise.reject(new Error('Startup requires the configured WebGL 2 backend.'));
    }
    const gl = window.canvas.getContext('webgl2', {
        alpha: alpha === 'true',
        antialias: antialias !== 'false',
        depth: true,
        stencil: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
    });
    if (!gl) {
        return Promise.reject(new Error('WebGL 2 is unavailable during game startup.'));
    }
    // The official first screen publishes this capability for the engine adapter.
    window.WebGL2RenderingContext = true;
    gl.clearColor(0.16, 0.24, 0.25, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return new Promise(resolve => {
        let image;
        // A host decoder that never signals completion must not block engine startup.
        const guard = setTimeout(finish, 500);
        function finish() {
            clearTimeout(guard);
            if (image) image.onload = image.onerror = null;
            image = null;
            resolve();
        }
        try {
            const poster = globalThis.__SINGULARITY_POSTER__;
            let chapter = 1;
            if (poster) {
                try {
                    const target = globalThis.__SINGULARITY_MINIGAME_TARGET__;
                    const host = target === 'taptap' ? globalThis.tap : target === 'wechat' ? wx : null;
                    const saved = host && host.getStorageSync(poster.key);
                    if (saved === '2' || (saved === '3' && poster.max >= 3)) chapter = Number(saved);
                } catch (_) { /* Local storage is optional for the cover. */ }
            }
            image = new Image();
            image.onerror = () => {
                if (chapter === 1) return finish();
                chapter = 1;
                image.src = 'white-stag.jpg';
            };
            image.onload = () => {
                if (!image) return;
                try {
                    paint(gl, image);
                    // Reuse the decoded host image through login and bundle loading.
                    if (poster && chapter > 1) Object.assign(poster, {chapter, image});
                } catch (error) {
                    console.warn('[Startup] Poster unavailable', error);
                } finally {
                    finish();
                }
            };
            image.src = chapter === 3 ? 'storm-estuary.jpg' : chapter === 2 ? 'split-peaks.jpg' : 'white-stag.jpg';
        } catch (error) {
            finish();
        }
    });
}

// One full-screen triangle. Match the centered cover crop used by the Cocos Sprite.
function paint(gl, image) {
    const program = gl.createProgram();
    const texture = gl.createTexture();
    function attach(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    try {
        attach(gl.VERTEX_SHADER, `#version 300 es
            uniform vec2 crop;
            out vec2 uv;
            void main() {
                vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
                uv = 0.5 + p * vec2(0.5, -0.5) * crop;
                gl_Position = vec4(p, 0.0, 1.0);
            }`);
        attach(gl.FRAGMENT_SHADER, `#version 300 es
            precision mediump float;
            uniform sampler2D picture;
            in vec2 uv;
            out vec4 color;
            void main() { color = texture(picture, uv); }`);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const ratio = w * image.height / (h * image.width);
        gl.viewport(0, 0, w, h);
        gl.uniform2f(gl.getUniformLocation(program, 'crop'), Math.min(1, ratio), Math.min(1, 1 / ratio));
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    } finally {
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.useProgram(null);
        gl.deleteTexture(texture);
        gl.deleteProgram(program);
    }
}

// Preserve the generated game.js promise chain without a separate splash or RAF loop.
function setProgress() {
    return Promise.resolve();
}

module.exports = {start, setProgress, end: setProgress};
