"use strict";
/// <reference types="chrome"/>
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var api_1 = require("../../lib/api");
// create context menus when extension is installed
chrome.runtime.onInstalled.addListener(function () {
    // Text selection context menu
    chrome.contextMenus.create({
        id: 'analyze-text',
        title: 'Analyze selected text for AI',
        contexts: ['selection'],
    });
    // Image context menu
    chrome.contextMenus.create({
        id: 'analyze-image',
        title: 'Check if image is AI-generated',
        contexts: ['image'],
    });
    // Video context menu
    chrome.contextMenus.create({
        id: 'analyze-video',
        title: 'Check if Video is AI-generated',
        contexts: ['video'],
    });
    console.log('AI Detector Extension: Context menus created');
});
// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(function (info, tab) { return __awaiter(void 0, void 0, void 0, function () {
    var result, _a, isAI, isAIImage, isAIVideo, error_1;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                console.log('Context menu clicked:', info.menuItemId);
                _b.label = 1;
            case 1:
                _b.trys.push([1, 15, , 16]);
                result = void 0;
                _a = info.menuItemId;
                switch (_a) {
                    case 'analyze-text': return [3 /*break*/, 2];
                    case 'analyze-image': return [3 /*break*/, 6];
                    case 'analyze-video': return [3 /*break*/, 10];
                }
                return [3 /*break*/, 14];
            case 2:
                if (!info.selectionText) return [3 /*break*/, 5];
                // show loading notification
                chrome.action.setBadgeText({ text: '...' });
                chrome.action.setBadgeBackgroundColor({ color: '#3B82F6' });
                return [4 /*yield*/, (0, api_1.analyzeText)(info.selectionText)
                    // store result for popup to display
                ];
            case 3:
                result = _b.sent();
                // store result for popup to display
                return [4 /*yield*/, chrome.storage.local.set({
                        lastResult: result,
                        lastType: 'text',
                        timestamp: Date.now()
                    })
                    // update badge with result
                ];
            case 4:
                // store result for popup to display
                _b.sent();
                isAI = result.predicted_label === 'ai_generated' || result.predicted_label === 'ai' || result.predicted_label === 'Fake';
                chrome.action.setBadgeText({ text: isAI ? 'AI' : 'OK' });
                chrome.action.setBadgeBackgroundColor({
                    color: isAI ? '#EF4444' : '#10B981'
                });
                // show notification
                chrome.notifications.create({
                    type: 'basic',
                    iconUrl: 'icons/icon48.png',
                    title: 'Text Analysis complete',
                    message: "Result: ".concat(result.predicted_label || result.prediction, "\nConfidence: ").concat((result.confidence * 100).toFixed(1), "%"),
                });
                _b.label = 5;
            case 5: return [3 /*break*/, 14];
            case 6:
                if (!info.srcUrl) return [3 /*break*/, 9];
                chrome.action.setBadgeText({ text: '...' });
                chrome.action.setBadgeBackgroundColor({ color: '#3B82F6' });
                return [4 /*yield*/, (0, api_1.analyzeImage)(info.srcUrl)];
            case 7:
                result = _b.sent();
                return [4 /*yield*/, chrome.storage.local.set({
                        lastResult: result,
                        lastType: 'image',
                        timestamp: Date.now()
                    })];
            case 8:
                _b.sent();
                isAIImage = result.predicted_label === 'ai_generated' || result.predicted_label === 'ai' || result.prediction === 'Fake';
                chrome.action.setBadgeText({ text: isAIImage ? 'AI' : 'OK' });
                chrome.action.setBadgeBackgroundColor({ color: isAIImage ? '#EF4444' : '#10B981' });
                chrome.notifications.create({
                    type: 'basic',
                    iconUrl: 'icons/icon48.png',
                    title: 'Image Analysis Complete',
                    message: "Result: ".concat(result.predicted_label || result.prediction, "\nConfidence: ").concat((result.confidence * 100).toFixed(1), "%"),
                });
                _b.label = 9;
            case 9: return [3 /*break*/, 14];
            case 10:
                if (!info.srcUrl) return [3 /*break*/, 13];
                chrome.action.setBadgeText({ text: '...' });
                chrome.action.setBadgeBackgroundColor({ color: '#3B82F^' });
                return [4 /*yield*/, (0, api_1.analyzeVideo)(info.srcUrl)];
            case 11:
                result = _b.sent();
                return [4 /*yield*/, chrome.storage.local.set({
                        lastResult: result,
                        lastType: 'video',
                        timestamp: Date.now()
                    })];
            case 12:
                _b.sent();
                isAIVideo = result.predicted_label === 'ai_generated' || result.predicted_label == 'ai' || result.prediction == 'Fake';
                chrome.action.setBadgeText({ text: isAIVideo ? 'AI' : 'OK' });
                chrome.action.setBadgeBackgroundColor({ color: isAIVideo ? '#EF4444' : '#10B981' });
                chrome.notifications.create({
                    type: 'basic',
                    iconUrl: 'icons/icon48.png',
                    title: 'Video Analysis Complete',
                    message: "Result: ".concat(result.prediction, "\nConfidence: ").concat((result.confidence * 100).toFixed(1)),
                });
                _b.label = 13;
            case 13: return [3 /*break*/, 14];
            case 14: return [3 /*break*/, 16];
            case 15:
                error_1 = _b.sent();
                console.error('Analysis failed:', error_1);
                chrome.action.setBadgeText({ text: '!' });
                chrome.action.setBadgeBackgroundColor({ color: '#EF4444' });
                chrome.notifications.create({
                    type: 'basic',
                    iconUrl: 'icons/icon48.png',
                    title: 'Analysis Failed',
                    message: error_1 instanceof Error ? error_1.message : 'Unknown error occurred',
                });
                return [3 /*break*/, 16];
            case 16: return [2 /*return*/];
        }
    });
}); });
// clear badge when popup is opened
chrome.action.onClicked.addListener(function () {
    chrome.action.setBadgeText({ text: '' });
});
