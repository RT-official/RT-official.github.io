/* fix-webm-duration v1.0.6. MIT License.
The MIT license

Copyright (c) 2018 Yury Sitnikov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

*/
(function (name, definition) {
    if (typeof define === 'function' && define.amd) { // RequireJS / AMD
        define(definition);
    } else if (typeof module !== 'undefined' && module.exports) { // CommonJS / Node.js
        module.exports = definition();
    } else { // Direct include
        window.ysFixWebmDuration = definition();
    }
})('fix-webm-duration', function () {
    /*
     * This is the list of possible WEBM file sections by their IDs.
     * Possible types: Container, Binary, Uint, Int, String, Float, Date
     */
    var sections = {
        0xa45dfa3: { name: 'EBML', type: 'Container' },
        0x286: { name: 'EBMLVersion', type: 'Uint' },
        0x2f7: { name: 'EBMLReadVersion', type: 'Uint' },
        0x2f2: { name: 'EBMLMaxIDLength', type: 'Uint' },
        0x2f3: { name: 'EBMLMaxSizeLength', type: 'Uint' },
        0x282: { name: 'DocType', type: 'String' },
        0x287: { name: 'DocTypeVersion', type: 'Uint' },
        0x285: { name: 'DocTypeReadVersion', type: 'Uint' },
        0x6c: { name: 'Void', type: 'Binary' },
        0x3f: { name: 'CRC-32', type: 'Binary' },
        0xb538667: { name: 'SignatureSlot', type: 'Container' },
        0x3e8a: { name: 'SignatureAlgo', type: 'Uint' },
        0x3e9a: { name: 'SignatureHash', type: 'Uint' },
        0x3ea5: { name: 'SignaturePublicKey', type: 'Binary' },
        0x3eb5: { name: 'Signature', type: 'Binary' },
        0x3e5b: { name: 'SignatureElements', type: 'Container' },
        0x3e7b: { name: 'SignatureElementList', type: 'Container' },
        0x2532: { name: 'SignedElement', type: 'Binary' },
        0x8538067: { name: 'Segment', type: 'Container' },
        0x14d9b74: { name: 'SeekHead', type: 'Container' },
        0xdbb: { name: 'Seek', type: 'Container' },
        0x13ab: { name: 'SeekID', type: 'Binary' },
        0x13ac: { name: 'SeekPosition', type: 'Uint' },
        0x549a966: { name: 'Info', type: 'Container' },
        0x33a4: { name: 'SegmentUID', type: 'Binary' },
        0x3384: { name: 'SegmentFilename', type: 'String' },
        0x1cb923: { name: 'PrevUID', type: 'Binary' },
        0x1c83ab: { name: 'PrevFilename', type: 'String' },
        0x1eb923: { name: 'NextUID', type: 'Binary' },
        0x1e83bb: { name: 'NextFilename', type: 'String' },
        0x444: { name: 'SegmentFamily', type: 'Binary' },
        0x2924: { name: 'ChapterTranslate', type: 'Container' },
        0x29fc: { name: 'ChapterTranslateEditionUID', type: 'Uint' },
        0x29bf: { name: 'ChapterTranslateCodec', type: 'Uint' },
        0x29a5: { name: 'ChapterTranslateID', type: 'Binary' },
        0xad7b1: { name: 'TimecodeScale', type: 'Uint' },
        0x489: { name: 'Duration', type: 'Float' },
        0x461: { name: 'DateUTC', type: 'Date' },
        0x3ba9: { name: 'Title', type: 'String' },
        0xd80: { name: 'MuxingApp', type: 'String' },
        0x1741: { name: 'WritingApp', type: 'String' },
        // 0xf43b675: { name: 'Cluster', type: 'Container' },
        0x67: { name: 'Timecode', type: 'Uint' },
        0x1854: { name: 'SilentTracks', type: 'Container' },
        0x18d7: { name: 'SilentTrackNumber', type: 'Uint' },
        0x27: { name: 'Position', type: 'Uint' },
        0x2b: { name: 'PrevSize', type: 'Uint' },
        0x23: { name: 'SimpleBlock', type: 'Binary' },
        0x20: { name: 'BlockGroup', type: 'Container' },
        0x21: { name: 'Block', type: 'Binary' },
        0x22: { name: 'BlockVirtual', type: 'Binary' },
        0x35a1: { name: 'BlockAdditions', type: 'Container' },
        0x26: { name: 'BlockMore', type: 'Container' },
        0x6e: { name: 'BlockAddID', type: 'Uint' },
        0x25: { name: 'BlockAdditional', type: 'Binary' },
        0x1b: { name: 'BlockDuration', type: 'Uint' },
        0x7a: { name: 'ReferencePriority', type: 'Uint' },
        0x7b: { name: 'ReferenceBlock', type: 'Int' },
        0x7d: { name: 'ReferenceVirtual', type: 'Int' },
        0x24: { name: 'CodecState', type: 'Binary' },
        0x35a2: { name: 'DiscardPadding', type: 'Int' },
        0xe: { name: 'Slices', type: 'Container' },
        0x68: { name: 'TimeSlice', type: 'Container' },
        0x4c: { name: 'LaceNumber', type: 'Uint' },
        0x4d: { name: 'FrameNumber', type: 'Uint' },
        0x4b: { name: 'BlockAdditionID', type: 'Uint' },
        0x4e: { name: 'Delay', type: 'Uint' },
        0x4f: { name: 'SliceDuration', type: 'Uint' },
        0x48: { name: 'ReferenceFrame', type: 'Container' },
        0x49: { name: 'ReferenceOffset', type: 'Uint' },
        0x4a: { name: 'ReferenceTimeCode', type: 'Uint' },
        0x2f: { name: 'EncryptedBlock', type: 'Binary' },
        0x654ae6b: { name: 'Tracks', type: 'Container' },
        0x2e: { name: 'TrackEntry', type: 'Container' },
        0x57: { name: 'TrackNumber', type: 'Uint' },
        0x33c5: { name: 'TrackUID', type: 'Uint' },
        0x3: { name: 'TrackType', type: 'Uint' },
        0x39: { name: 'FlagEnabled', type: 'Uint' },
        0x8: { name: 'FlagDefault', type: 'Uint' },
        0x15aa: { name: 'FlagForced', type: 'Uint' },
        0x1c: { name: 'FlagLacing', type: 'Uint' },
        0x2de7: { name: 'MinCache', type: 'Uint' },
        0x2df8: { name: 'MaxCache', type: 'Uint' },
        0x3e383: { name: 'DefaultDuration', type: 'Uint' },
        0x34e7a: { name: 'DefaultDecodedFieldDuration', type: 'Uint' },
        0x3314f: { name: 'TrackTimecodeScale', type: 'Float' },
        0x137f: { name: 'TrackOffset', type: 'Int' },
        0x15ee: { name: 'MaxBlockAdditionID', type: 'Uint' },
        0x136e: { name: 'Name', type: 'String' },
        0x2b59c: { name: 'Language', type: 'String' },
        0x6: { name: 'CodecID', type: 'String' },
        0x23a2: { name: 'CodecPrivate', type: 'Binary' },
        0x58688: { name: 'CodecName', type: 'String' },
        0x3446: { name: 'AttachmentLink', type: 'Uint' },
        0x1a9697: { name: 'CodecSettings', type: 'String' },
        0x1b4040: { name: 'CodecInfoURL', type: 'String' },
        0x6b240: { name: 'CodecDownloadURL', type: 'String' },
        0x2a: { name: 'CodecDecodeAll', type: 'Uint' },
        0x2fab: { name: 'TrackOverlay', type: 'Uint' },
        0x16aa: { name: 'CodecDelay', type: 'Uint' },
        0x16bb: { name: 'SeekPreRoll', type: 'Uint' },
        0x2624: { name: 'TrackTranslate', type: 'Container' },
        0x26fc: { name: 'TrackTranslateEditionUID', type: 'Uint' },
        0x26bf: { name: 'TrackTranslateCodec', type: 'Uint' },
        0x26a5: { name: 'TrackTranslateTrackID', type: 'Binary' },
        0x60: { name: 'Video', type: 'Container' },
        0x1a: { name: 'FlagInterlaced', type: 'Uint' },
        0x13b8: { name: 'StereoMode', type: 'Uint' },
        0x13c0: { name: 'AlphaMode', type: 'Uint' },
        0x13b9: { name: 'OldStereoMode', type: 'Uint' },
        0x30: { name: 'PixelWidth', type: 'Uint' },
        0x3a: { name: 'PixelHeight', type: 'Uint' },
        0x14aa: { name: 'PixelCropBottom', type: 'Uint' },
        0x14bb: { name: 'PixelCropTop', type: 'Uint' },
        0x14cc: { name: 'PixelCropLeft', type: 'Uint' },
        0x14dd: { name: 'PixelCropRight', type: 'Uint' },
        0x14b0: { name: 'DisplayWidth', type: 'Uint' },
        0x14ba: { name: 'DisplayHeight', type: 'Uint' },
        0x14b2: { name: 'DisplayUnit', type: 'Uint' },
        0x14b3: { name: 'AspectRatioType', type: 'Uint' },
        0xeb524: { name: 'ColourSpace', type: 'Binary' },
        0xfb523: { name: 'GammaValue', type: 'Float' },
        0x383e3: { name: 'FrameRate', type: 'Float' },
        0x61: { name: 'Audio', type: 'Container' },
        0x35: { name: 'SamplingFrequency', type: 'Float' },
        0x38b5: { name: 'OutputSamplingFrequency', type: 'Float' },
        0x1f: { name: 'Channels', type: 'Uint' },
        0x3d7b: { name: 'ChannelPositions', type: 'Binary' },
        0x2264: { name: 'BitDepth', type: 'Uint' },
        0x62: { name: 'TrackOperation', type: 'Container' },
        0x63: { name: 'TrackCombinePlanes', type: 'Container' },
        0x64: { name: 'TrackPlane', type: 'Container' },
        0x65: { name: 'TrackPlaneUID', type: 'Uint' },
        0x66: { name: 'TrackPlaneType', type: 'Uint' },
        0x69: { name: 'TrackJoinBlocks', type: 'Container' },
        0x6d: { name: 'TrackJoinUID', type: 'Uint' },
        0x40: { name: 'TrickTrackUID', type: 'Uint' },
        0x41: { name: 'TrickTrackSegmentUID', type: 'Binary' },
        0x46: { name: 'TrickTrackFlag', type: 'Uint' },
        0x47: { name: 'TrickMasterTrackUID', type: 'Uint' },
        0x44: { name: 'TrickMasterTrackSegmentUID', type: 'Binary' },
        0x2d80: { name: 'ContentEncodings', type: 'Container' },
        0x2240: { name: 'ContentEncoding', type: 'Container' },
        0x1031: { name: 'ContentEncodingOrder', type: 'Uint' },
        0x1032: { name: 'ContentEncodingScope', type: 'Uint' },
        0x1033: { name: 'ContentEncodingType', type: 'Uint' },
        0x1034: { name: 'ContentCompression', type: 'Container' },
        0x254: { name: 'ContentCompAlgo', type: 'Uint' },
        0x255: { name: 'ContentCompSettings', type: 'Binary' },
        0x1035: { name: 'ContentEncryption', type: 'Container' },
        0x7e1: { name: 'ContentEncAlgo', type: 'Uint' },
        0x7e2: { name: 'ContentEncKeyID', type: 'Binary' },
        0x7e3: { name: 'ContentSignature', type: 'Binary' },
        0x7e4: { name: 'ContentSigKeyID', type: 'Binary' },
        0x7e5: { name: 'ContentSigAlgo', type: 'Uint' },
        0x7e6: { name: 'ContentSigHashAlgo', type: 'Uint' },
        0xc53bb6b: { name: 'Cues', type: 'Container' },
        0x3b: { name: 'CuePoint', type: 'Container' },
        0x33: { name: 'CueTime', type: 'Uint' },
        0x37: { name: 'CueTrackPositions', type: 'Container' },
        0x77: { name: 'CueTrack', type: 'Uint' },
        0x71: { name: 'CueClusterPosition', type: 'Uint' },
        0x70: { name: 'CueRelativePosition', type: 'Uint' },
        0x32: { name: 'CueDuration', type: 'Uint' },
        0x1378: { name: 'CueBlockNumber', type: 'Uint' },
        0x6a: { name: 'CueCodecState', type: 'Uint' },
        0x5b: { name: 'CueReference', type: 'Container' },
        0x16: { name: 'CueRefTime', type: 'Uint' },
        0x17: { name: 'CueRefCluster', type: 'Uint' },
        0x135f: { name: 'CueRefNumber', type: 'Uint' },
        0x6b: { name: 'CueRefCodecState', type: 'Uint' },
        0x941a469: { name: 'Attachments', type: 'Container' },
        0x21a7: { name: 'AttachedFile', type: 'Container' },
        0x67e: { name: 'FileDescription', type: 'String' },
        0x66e: { name: 'FileName', type: 'String' },
        0x660: { name: 'FileMimeType', type: 'String' },
        0x65c: { name: 'FileData', type: 'Binary' },
        0x6ae: { name: 'FileUID', type: 'Uint' },
        0x675: { name: 'FileReferral', type: 'Binary' },
        0x661: { name: 'FileUsedStartTime', type: 'Uint' },
        0x662: { name: 'FileUsedEndTime', type: 'Uint' },
        0x43a770: { name: 'Chapters', type: 'Container' },
        0x5b9: { name: 'EditionEntry', type: 'Container' },
        0x5bc: { name: 'EditionUID', type: 'Uint' },
        0x5bd: { name: 'EditionFlagHidden', type: 'Uint' },
        0x5db: { name: 'EditionFlagDefault', type: 'Uint' },
        0x5dd: { name: 'EditionFlagOrdered', type: 'Uint' },
        0x36: { name: 'ChapterAtom', type: 'Container' },
        0x33c4: { name: 'ChapterUID', type: 'Uint' },
        0x1654: { name: 'ChapterStringUID', type: 'String' },
        0x11: { name: 'ChapterTimeStart', type: 'Uint' },
        0x12: { name: 'ChapterTimeEnd', type: 'Uint' },
        0x18: { name: 'ChapterFlagHidden', type: 'Uint' },
        0x598: { name: 'ChapterFlagEnabled', type: 'Uint' },
        0x2e67: { name: 'ChapterSegmentUID', type: 'Binary' },
        0x2ebc: { name: 'ChapterSegmentEditionUID', type: 'Uint' },
        0x23c3: { name: 'ChapterPhysicalEquiv', type: 'Uint' },
        0xf: { name: 'ChapterTrack', type: 'Container' },
        0x9: { name: 'ChapterTrackNumber', type: 'Uint' },
        0x0: { name: 'ChapterDisplay', type: 'Container' },
        0x5: { name: 'ChapString', type: 'String' },
        0x37c: { name: 'ChapLanguage', type: 'String' },
        0x37e: { name: 'ChapCountry', type: 'String' },
        0x2944: { name: 'ChapProcess', type: 'Container' },
        0x2955: { name: 'ChapProcessCodecID', type: 'Uint' },
        0x50d: { name: 'ChapProcessPrivate', type: 'Binary' },
        0x2911: { name: 'ChapProcessCommand', type: 'Container' },
        0x2922: { name: 'ChapProcessTime', type: 'Uint' },
        0x2933: { name: 'ChapProcessData', type: 'Binary' },
        0x254c367: { name: 'Tags', type: 'Container' },
        0x3373: { name: 'Tag', type: 'Container' },
        0x23c0: { name: 'Targets', type: 'Container' },
        0x28ca: { name: 'TargetTypeValue', type: 'Uint' },
        0x23ca: { name: 'TargetType', type: 'String' },
        0x23c5: { name: 'TagTrackUID', type: 'Uint' },
        0x23c9: { name: 'TagEditionUID', type: 'Uint' },
        0x23c4: { name: 'TagChapterUID', type: 'Uint' },
        0x23c6: { name: 'TagAttachmentUID', type: 'Uint' },
        0x27c8: { name: 'SimpleTag', type: 'Container' },
        0x5a3: { name: 'TagName', type: 'String' },
        0x47a: { name: 'TagLanguage', type: 'String' },
        0x484: { name: 'TagDefault', type: 'Uint' },
        0x487: { name: 'TagString', type: 'String' },
        0x485: { name: 'TagBinary', type: 'Binary' }
    };

    function doInherit(newClass, baseClass) {
        newClass.prototype = Object.create(baseClass.prototype);
        newClass.prototype.constructor = newClass;
    }

    function WebmBase(name, type) {
        this.name = name || 'Unknown';
        this.type = type || 'Unknown';
    }
    WebmBase.prototype.updateBySource = function() { };
    WebmBase.prototype.setSource = function(source) {
        this.source = source;
        this.updateBySource();
    };
    WebmBase.prototype.updateByData = function() { };
    WebmBase.prototype.setData = function(data) {
        this.data = data;
        this.updateByData();
    };

    function WebmUint(name, type) {
        WebmBase.call(this, name, type || 'Uint');
    }
    doInherit(WebmUint, WebmBase);
    function padHex(hex) {
        return hex.length % 2 === 1 ? '0' + hex : hex;
    }
    WebmUint.prototype.updateBySource = function() {
        // use hex representation of a number instead of number value
        this.data = '';
        for (var i = 0; i < this.source.length; i++) {
            var hex = this.source[i].toString(16);
            this.data += padHex(hex);
        }
    };
    WebmUint.prototype.updateByData = function() {
        var length = this.data.length / 2;
        this.source = new Uint8Array(length);
        for (var i = 0; i < length; i++) {
            var hex = this.data.substr(i * 2, 2);
            this.source[i] = parseInt(hex, 16);
        }
    };
    WebmUint.prototype.getValue = function() {
        return parseInt(this.data, 16);
    };
    WebmUint.prototype.setValue = function(value) {
        this.setData(padHex(value.toString(16)));
    };

    function WebmFloat(name, type) {
        WebmBase.call(this, name, type || 'Float');
    }
    doInherit(WebmFloat, WebmBase);
    WebmFloat.prototype.getFloatArrayType = function() {
        return this.source && this.source.length === 4 ? Float32Array : Float64Array;
    };
    WebmFloat.prototype.updateBySource = function() {
        var byteArray = this.source.reverse();
        var floatArrayType = this.getFloatArrayType();
        var floatArray = new floatArrayType(byteArray.buffer);
        this.data = floatArray[0];
    };
    WebmFloat.prototype.updateByData = function() {
        var floatArrayType = this.getFloatArrayType();
        var floatArray = new floatArrayType([ this.data ]);
        var byteArray = new Uint8Array(floatArray.buffer);
        this.source = byteArray.reverse();
    };
    WebmFloat.prototype.getValue = function() {
        return this.data;
    };
    WebmFloat.prototype.setValue = function(value) {
        this.setData(value);
    };

    function WebmContainer(name, type) {
        WebmBase.call(this, name, type || 'Container');
    }
    doInherit(WebmContainer, WebmBase);
    WebmContainer.prototype.readByte = function() {
        return this.source[this.offset++];
    };
    WebmContainer.prototype.readUint = function() {
        var firstByte = this.readByte();
        var bytes = 8 - firstByte.toString(2).length;
        var value = firstByte - (1 << (7 - bytes));
        for (var i = 0; i < bytes; i++) {
            // don't use bit operators to support x86
            value *= 256;
            value += this.readByte();
        }
        return value;
    };
    WebmContainer.prototype.updateBySource = function() {
        this.data = [];
        for (this.offset = 0; this.offset < this.source.length; this.offset = end) {
            var id = this.readUint();
            var len = this.readUint();
            var end = Math.min(this.offset + len, this.source.length);
            var data = this.source.slice(this.offset, end);

            var info = sections[id] || { name: 'Unknown', type: 'Unknown' };
            var ctr = WebmBase;
            switch (info.type) {
                case 'Container':
                    ctr = WebmContainer;
                    break;
                case 'Uint':
                    ctr = WebmUint;
                    break;
                case 'Float':
                    ctr = WebmFloat;
                    break;
            }
            var section = new ctr(info.name, info.type);
            section.setSource(data);
            this.data.push({
                id: id,
                idHex: id.toString(16),
                data: section
            });
        }
    };
    WebmContainer.prototype.writeUint = function(x, draft) {
        for (var bytes = 1, flag = 0x80; x >= flag && bytes < 8; bytes++, flag *= 0x80) { }

        if (!draft) {
            var value = flag + x;
            for (var i = bytes - 1; i >= 0; i--) {
                // don't use bit operators to support x86
                var c = value % 256;
                this.source[this.offset + i] = c;
                value = (value - c) / 256;
            }
        }

        this.offset += bytes;
    };
    WebmContainer.prototype.writeSections = function(draft) {
        this.offset = 0;
        for (var i = 0; i < this.data.length; i++) {
            var section = this.data[i],
                content = section.data.source,
                contentLength = content.length;
            this.writeUint(section.id, draft);
            this.writeUint(contentLength, draft);
            if (!draft) {
                this.source.set(content, this.offset);
            }
            this.offset += contentLength;
        }
        return this.offset;
    };
    WebmContainer.prototype.updateByData = function() {
        // run without accessing this.source to determine total length - need to know it to create Uint8Array
        var length = this.writeSections('draft');
        this.source = new Uint8Array(length);
        // now really write data
        this.writeSections();
    };
    WebmContainer.prototype.getSectionById = function(id) {
        for (var i = 0; i < this.data.length; i++) {
            var section = this.data[i];
            if (section.id === id) {
                return section.data;
            }
        }
        return null;
    };

    function WebmFile(source) {
        WebmContainer.call(this, 'File', 'File');
        this.setSource(source);
    }
    doInherit(WebmFile, WebmContainer);
    WebmFile.prototype.fixDuration = function(duration, options) {
        var logger = options && options.logger;
        if (logger === undefined) {
            logger = function(message) {
                console.log(message);
            };
        } else if (!logger) {
            logger = function() { };
        }

        var segmentSection = this.getSectionById(0x8538067);
        if (!segmentSection) {
            logger('[fix-webm-duration] Segment section is missing');
            return false;
        }

        var infoSection = segmentSection.getSectionById(0x549a966);
        if (!infoSection) {
            logger('[fix-webm-duration] Info section is missing');
            return false;
        }

        var timeScaleSection = infoSection.getSectionById(0xad7b1);
        if (!timeScaleSection) {
            logger('[fix-webm-duration] TimecodeScale section is missing');
            return false;
        }

        var durationSection = infoSection.getSectionById(0x489);
        if (durationSection) {
            if (durationSection.getValue() <= 0) {
                logger(`[fix-webm-duration] Duration section is present, but the value is ${durationSection.getValue()}`);
                durationSection.setValue(duration);
            } else {
                logger(`[fix-webm-duration] Duration section is present, and the value is ${durationSection.getValue()}`);
                return false;
            }
        } else {
            logger('[fix-webm-duration] Duration section is missing');
            // append Duration section
            durationSection = new WebmFloat('Duration', 'Float');
            durationSection.setValue(duration);
            infoSection.data.push({
                id: 0x489,
                data: durationSection
            });
        }

        // set default time scale to 1 millisecond (1000000 nanoseconds)
        timeScaleSection.setValue(1000000);
        infoSection.updateByData();
        segmentSection.updateByData();
        this.updateByData();

        return true;
    };
    WebmFile.prototype.toBlob = function(mimeType) {
        return new Blob([ this.source.buffer ], { type: mimeType || 'video/webm' });
    };

    function fixWebmDuration(blob, duration, callback, options) {
        // The callback may be omitted - then the third argument is options
        if (typeof callback === "object") {
            options = callback;
            callback = undefined;
        }

        if (!callback) {
            return new Promise(function(resolve) {
                fixWebmDuration(blob, duration, resolve, options);
            });
        }

        try {
            var reader = new FileReader();
            reader.onloadend = function() {
                try {
                    var file = new WebmFile(new Uint8Array(reader.result));
                    if (file.fixDuration(duration, options)) {
                        blob = file.toBlob(blob.type);
                    }
                } catch (ex) {
                    // ignore
                }
                callback(blob);
            };
            reader.readAsArrayBuffer(blob);
        } catch (ex) {
            callback(blob);
        }
    }

    // Support AMD import default
    fixWebmDuration.default = fixWebmDuration;

    return fixWebmDuration;
});

/* ============================================================
   Rises — moduł społecznościowy (zakładka „Wideo") + brama admina
   Wstrzykiwany do APK przez tools/social_tab.py (marker: rise-social).
   Czysty JS (bez JSX/React) — montowany w div wyrenderowany przez bundle.
   ============================================================ */
(function () {
  if (window.RISE_SOCIAL) return;

  var SB = 'https://zxmnhbkqhupoaaocwzhw.supabase.co';
  var KEY = 'sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
  var STORE_KEY = 'sb-zxmnhbkqhupoaaocwzhw-auth-token';

  /* ---------- sesja / REST ---------- */
  function session() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o) return null;
      if (o.access_token) return o;
      if (o.currentSession && o.currentSession.access_token) return o.currentSession;
      if (o.session && o.session.access_token) return o.session;
      return null;
    } catch (e) { return null; }
  }
  function token() { var s = session(); return s ? s.access_token : null; }
  function myEmail() { var s = session(); return s && s.user ? (s.user.email || '') : ''; }
  function myId() { var s = session(); return s && s.user ? s.user.id : ''; }

  function rpc(name, args) {
    var t = token();
    return fetch(SB + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: {
        apikey: KEY,
        Authorization: 'Bearer ' + (t || KEY),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(args || {})
    }).then(function (r) {
      return r.text().then(function (txt) {
        var d = null;
        try { d = txt ? JSON.parse(txt) : null; } catch (e) { d = null; }
        if (!r.ok) throw new Error((d && (d.message || d.error)) || ('HTTP ' + r.status));
        return d;
      });
    });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function timeAgo(iso) {
    var t = new Date(iso).getTime();
    if (!t) return '';
    var s = Math.max(1, Math.floor((Date.now() - t) / 1000));
    if (s < 60) return 'teraz';
    var m = Math.floor(s / 60); if (m < 60) return m + ' min';
    var h = Math.floor(m / 60); if (h < 24) return h + ' godz.';
    var d = Math.floor(h / 24); if (d < 7) return d + ' dni';
    return new Date(iso).toLocaleDateString('pl-PL');
  }
  function nfmt(n) {
    n = Number(n) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace('.0', '') + ' mln';
    if (n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + ' tys.';
    return String(n);
  }

  /* ---------- stos nakładek: X oraz systemowy przycisk „wstecz" ---------- */
  /* Zamienia błąd techniczny na komunikat po polsku.
     Do użytkownika nie może trafić tekst typu „self.x is not a function". */
  function safeMsg(e, fallback) {
    var m = '';
    try {
      m = (e && (e.message || e.error_description || e.error)) || '';
      if (typeof m !== 'string') m = '';
    } catch (x) { m = ''; }
    var tech = /is not a function|is not defined|undefined|null|supabase|rpc|relation|column|violates|PGRST|JWT|fetch|network|timeout|_row|schema|SQL/i.test(m) ||
               /[a-z]+_[a-z]+/.test(m);
    if (!m || tech) return fallback || 'Coś poszło nie tak. Spróbuj ponownie.';
    return m;
  }

  var LAYERS = [];
  function pushLayer(close) {
    LAYERS.push(close);
    try { history.pushState({ rsLayer: LAYERS.length }, ''); } catch (e) {}
  }
  function popLayer() {
    var fn = LAYERS.pop();
    if (fn) { try { fn(); } catch (e) {} }
  }
  function unbindLayer(close) {
    var i = LAYERS.indexOf(close);
    if (i >= 0) LAYERS.splice(i, 1);
  }
  window.addEventListener('popstate', function () {
    // cofnięcie gestem / przyciskiem wstecz zamyka wierzchnią nakładkę
    if (LAYERS.length) popLayer();
  });
  document.addEventListener('backbutton', function (e) {
    if (LAYERS.length) {
      if (e && e.preventDefault) e.preventDefault();
      popLayer();
    }
  }, false);


  /* ============================================================
     LIVE przez WebRTC — ten sam mechanizm co połączenia 1:1:
     sygnalizacja przez Supabase Realtime (broadcast), dźwięk i obraz P2P.
     Nadawca wysyła ofertę każdemu widzowi, widzowie odpowiadają (SFU-less).
     ============================================================ */
  /* Serwery ICE: STUN wystarcza, gdy obie strony mają zwykle łącze; TURN ratuje
     połączenia za NAT-em symetrycznym (sieć komórkowa, firmowe WiFi).
     Własny TURN można podać w localStorage: rise-turn = "turn:host:3478|user|haslo". */
  function iceServers() {
    var out = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' }
    ];
    try {
      var custom = localStorage.getItem('rise-turn');
      if (custom && custom.indexOf('|') > 0) {
        var p = custom.split('|');
        out.push({ urls: [p[0]], username: p[1], credential: p[2] });
        if (p[0].indexOf('turn:') === 0 && p[0].indexOf(':443') < 0) {
          out.push({ urls: [p[0].replace('turn:', 'turns:')], username: p[1], credential: p[2] });
        }
      }
    } catch (e) {}
    [{ urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
     { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
     { urls: 'turns:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
    ].forEach(function (x) { out.push(x); });
    return out;
  }
  var RTC_ICE = iceServers();

  function LiveChannel(streamId, handlers) {
    var topic = 'realtime:live:' + streamId;  // Supabase Realtime wymaga prefiksu `realtime:`
    var url = SB.replace('https://', 'wss://') + '/realtime/v1/websocket?apikey=' + KEY + '&vsn=1.0.0';
    var ws = null, ref = 0, joined = false, queue = [], hb = null, dead = false, retry = null;

    function raw(msg) { try { ws.send(JSON.stringify(msg)); } catch (e) {} }
    function beat() {
      if (ws && ws.readyState === 1) raw({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++ref) });
    }
    function connect() {
      if (dead) return;
      try { ws = new WebSocket(url); } catch (e) { return; }
      ws.onopen = function () {
        var jr = String(++ref);
        raw({ topic: topic, event: 'phx_join', payload: { config: { broadcast: { self: false } } }, ref: jr, join_ref: jr });
        clearInterval(hb);
        hb = setInterval(beat, 25000);
      };
      ws.onmessage = function (ev) {
        var m = null;
        try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.event === 'phx_reply' && m.payload && m.payload.status === 'ok' && !joined) {
          joined = true;
          var q = queue; queue = [];
          q.forEach(function (x) { x.join_ref = m.ref; raw(x); });
          if (handlers.onReady) { try { handlers.onReady(); } catch (e) {} }
          return;
        }
        if (m.event === 'phx_error' || m.event === 'phx_close') { joined = false; return; }
        if (m.event === 'broadcast' && m.payload && m.payload.payload && handlers.onMessage) {
          try { handlers.onMessage(m.payload.event, m.payload.payload); } catch (e) {}
        }
      };
      ws.onclose = function () {
        joined = false; clearInterval(hb);
        if (!dead) { clearTimeout(retry); retry = setTimeout(connect, 2500); }
      };
    }
    connect();

    return {
      send: function (event, payload) {
        var msg = { topic: topic, event: 'broadcast', payload: { type: 'broadcast', event: event, payload: payload || {} }, ref: String(++ref) };
        if (ws && ws.readyState === 1 && joined) raw(msg); else queue.push(msg);
      },
      close: function () {
        dead = true; clearInterval(hb); clearTimeout(retry);
        try { if (ws && ws.readyState === 1) raw({ topic: topic, event: 'phx_leave', payload: {}, ref: String(++ref) }); } catch (e) {}
        try { if (ws) ws.close(); } catch (e) {}
        ws = null;
      }
    };
  }

  function LiveRTC(opts) {
    var me = myId();
    var isHost = !!opts.isHost;
    var peers = {};
    var local = null;
    var closed = false;
    var hostTimer = null;
    var hostId = opts.hostId || '';
    var videoEl = opts.videoEl;
    var status = opts.onStatus || function () {};
    var onViewers = function () {};
    function viewersChanged() { try { onViewers(Object.keys(peers).length); } catch (e) {} }

    var ch = LiveChannel(opts.streamId, {
      onReady: function () {
        if (isHost) { ch.send('host-online', { from: me }); hostTimer = setInterval(function () { ch.send('host-online', { from: me }); }, 8000); }
        else ch.send('viewer-join', { from: me });
      },
      onMessage: function (event, p) {
        if (closed || !p || !p.from || p.from === me) return;
        if (p.to && p.to !== me) return;
        if (isHost) {
          if (event === 'viewer-join') { offerTo(p.from); viewersChanged(); }
          else if (event === 'answer') {
            var pc = peers[p.from];
            if (pc && p.sdp) pc.setRemoteDescription(new RTCSessionDescription(p.sdp)).catch(function () {});
          } else if (event === 'ice' && peers[p.from] && p.candidate) {
            peers[p.from].addIceCandidate(new RTCIceCandidate(p.candidate)).catch(function () {});
          } else if (event === 'viewer-leave') { closePeer(p.from); viewersChanged(); }
        } else {
          if (!hostId) hostId = p.from;
          if (event === 'host-online') {
            if (!peers[hostId] || peers[hostId].connectionState === 'failed' || peers[hostId].connectionState === 'closed') {
              ch.send('viewer-join', { from: me });
              status('Czekam na obraz od nadawcy…');
            }
          } else if (event === 'offer' && p.sdp) {
            var pc2 = peer(p.from);
            pc2.setRemoteDescription(new RTCSessionDescription(p.sdp)).then(function () {
              return pc2.createAnswer();
            }).then(function (a) {
              return pc2.setLocalDescription(a);
            }).then(function () {
              ch.send('answer', { to: p.from, from: me, sdp: pc2.localDescription });
            }).catch(function () {});
          } else if (event === 'ice' && peers[p.from] && p.candidate) {
            peers[p.from].addIceCandidate(new RTCIceCandidate(p.candidate)).catch(function () {});
          } else if (event === 'live-full') {
            status('Transmisja jest pełna — spróbuj za chwilę.');
          }
        }
      }
    });

    function peer(id) {
      if (peers[id]) return peers[id];
      var pc = new RTCPeerConnection({ iceServers: RTC_ICE });
      pc.onicecandidate = function (e) {
        if (e.candidate) ch.send('ice', { to: id, from: me, candidate: e.candidate });
      };
      if (isHost) {
        if (local) local.getTracks().forEach(function (t) { try { pc.addTrack(t, local); } catch (e) {} });
      } else {
        pc.ontrack = function (e) {
          if (e.streams && e.streams[0] && videoEl) {
            videoEl.srcObject = e.streams[0];
            videoEl.muted = false;
            videoEl.play().catch(function () {});
            status('connected');
          }
        };
        pc.onconnectionstatechange = function () {
          if (pc.connectionState === 'connected') status('connected');
          if (pc.connectionState === 'failed') status('Brak połączenia — sprawdź internet.');
        };
      }
      peers[id] = pc;
      return pc;
    }

    function closePeer(id) {
      var pc = peers[id];
      if (!pc) return;
      try { pc.close(); } catch (e) {}
      delete peers[id];
    }

    var MAX_P2P = 8; // każdy widz to osobny strumień w górę — więcej nie zmieści się w paśmie telefonu
    function offerTo(viewerId) {
      if (!local) return;
      if (Object.keys(peers).length >= MAX_P2P && !peers[viewerId]) {
        ch.send('live-full', { to: viewerId, from: me });
        return;
      }
      var pc = peer(viewerId);
      pc.createOffer().then(function (o) {
        return pc.setLocalDescription(o);
      }).then(function () {
        ch.send('offer', { to: viewerId, from: me, sdp: pc.localDescription });
      }).catch(function () {});
    }

    return {
      set onViewers(fn) { onViewers = fn || function () {}; },
      closePeer: closePeer,
      setLocal: function (st) {
        local = st;
        if (isHost && videoEl) {
        videoEl.srcObject = st;
        videoEl.muted = true;                       // własny mikrofon daje sprzężenie
        videoEl.setAttribute('playsinline', '');
        var pr = videoEl.play();
        if (pr && pr.catch) pr.catch(function () {});
        status('live-preview');                     // podgląd gotowy: chowamy „Włączam kamerę…”
      }
      },
      announce: function () { if (isHost) ch.send('host-online', { from: me }); },
      /* wyłączenie kamerki / mikrofonu: ścieżka zostaje (żeby połączenie nie padło),
         tylko przestaje nadawać — widzowie zamiast obrazu widzą awatar/napis */
      track: function (kind) {
        if (!local) return null;
        var t = kind === 'audio' ? local.getAudioTracks()[0] : local.getVideoTracks()[0];
        return t || null;
      },
      setEnabled: function (kind, on) {
        var t = this.track(kind);
        if (t) t.enabled = !!on;
        return !!t && t.enabled;
      },
      close: function () {
        closed = true;
        clearInterval(hostTimer);
        Object.keys(peers).forEach(closePeer);
        ch.send('viewer-leave', { from: me });
        ch.close();
        if (local) { try { local.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} local = null; }
      }
    };
  }

  /* ---------- wspólne „audio focus” z zakładką Muzyka (v2.83.0) ----------
     Dzięki temu film albo transmisja zatrzymują muzykę, a wejście do Muzyki
     zatrzymuje film — nic nie gra w tle po przełączeniu zakładki. */
  var RA = window.RISE_AUDIO = window.RISE_AUDIO || { stops: {} };
  RA.register = RA.register || function (id, fn) { RA.stops[id] = fn; };
  RA.pauseOthers = RA.pauseOthers || function (id) {
    Object.keys(RA.stops).forEach(function (k) {
      if (k !== id) { try { RA.stops[k](); } catch (e) {} }
    });
  };
  RA.register('live', function () {
    try {
      var box = document.querySelector('.rs-live');
      if (!box) return;
      var stop = box.__riseStop;
      if (typeof stop === 'function') stop();
    } catch (e) {}
  });
  RA.register('feed', function () {
    try {
      var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
      if (f && f.pauseAll) f.pauseAll();
    } catch (e) {}
  });

  /* ---------- „nic nie gra w tle” (v2.83.0) ----------
     Bundle przy przełączaniu zakładek tylko ukrywa widok Wideo i transmisji,
     więc <video> grał dalej (użytkownik słyszał dźwięk filmu na innych
     zakładkach, także w LIVE). Kontrola co 700 ms zatrzymuje to, czego nie
     widać; Muzyka ma własny rejestr i może grać w tle dalej. */
  (function audioGuard() {
    function shown(node) {
      try {
        if (!node || !node.isConnected) return false;
        var r = node.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return false;
        if (r.bottom < 0 || r.top > (window.innerHeight || 0) + 40) return false;
        var st = window.getComputedStyle(node);
        if (st.display === 'none' || st.visibility === 'hidden') return false;
        return true;
      } catch (e) { return false; }
    }
    var wasFeedShown = false;
    setInterval(function () {
      try {
        var hidden = document.visibilityState === 'hidden';
        var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
        var feedOn = !hidden && f && shown(f.root);
        if (!feedOn && RA.stops.feed) RA.stops.feed.call(null);
        if (feedOn && !wasFeedShown && f && !f.root.querySelector('.rs-profile,.rs-single,.rs-creator')) {
          if (window.__riseFeedNeedsRefresh) { window.__riseFeedNeedsRefresh = false; try { f.load(true); } catch (_) {} }
          // wracamy do zakładki Wideo — zdejmujemy „wstrzymane przez użytkownika”,
          // żeby film znowu zagrał (także po tymczasowym wyciszeniu)
          var cards = f.wrap.querySelectorAll('.rs-card');
          for (var i = 0; i < cards.length; i++) {
            cards[i].removeAttribute('data-userpaused');
            cards[i].classList.remove('is-paused');
          }
          // i wznawiamy film z karty na środku ekranu
          if (f.syncActive) { f.activeIdx = -1; try { f.syncActive(); } catch (e) {} }
        }
        wasFeedShown = !!feedOn;
        var liveBox = document.querySelector('.rs-live');
        if ((hidden || !shown(liveBox)) && RA.stops.live) RA.stops.live.call(null);
      } catch (e) {}
    }, 700);
  })();

  /* ============================================================
     NASZE FILMY (RT studios) — wbudowane w aplikację
     Gotowe pliki MP4 leżą w APK/PWA w katalogu `assets/`, więc filmy
     naszego studia widać w zakładce „Wideo” od razu po instalacji:
     bez wgrywania, bez internetu i bez czekania na serwer.
     ============================================================ */
  var LS_STUDIO_SAVED = 'rise-studio-saved-v1';
  function studioSaved() {
    try { return JSON.parse(localStorage.getItem(LS_STUDIO_SAVED) || '{}') || {}; } catch (e) { return {}; }
  }
  function isStudioSaved(id) { return !!studioSaved()[id]; }
  function setStudioSaved(id, on) {
    var m = studioSaved();
    if (on) m[id] = 1; else delete m[id];
    try { localStorage.setItem(LS_STUDIO_SAVED, JSON.stringify(m)); } catch (e) {}
  }

  var RISE_VIDEOS = [
    { id: 'rv-skyline', title: 'Skyline', clip: 'assets/rise-skyline-video.mp4', len: 24,
      caption: 'Świt nad górami — teledysk do utworu „Skyline”. Obraz i muzyka: RT studios.' },
    { id: 'rv-midnight', title: 'Midnight Drive', clip: 'assets/rise-midnight-video.mp4', len: 24,
      caption: 'Nocna droga, gwiazdy i księżyc — teledysk do „Midnight Drive”. RT studios.' },
    { id: 'rv-neon', title: 'Neon Pulse', clip: 'assets/rise-neon-feed.mp4', len: 16,
      caption: 'Neonowe miasto po zmroku — krótki film do utworu „Neon Pulse”. RT studios.' },
    { id: 'rv-horizon', title: 'Horizon', clip: 'assets/rise-horizon-feed.mp4', len: 16,
      caption: 'Wydmy i wielkie słońce — film do utworu „Horizon”. RT studios.' }
  ];
  function riseVideo(id) {
    for (var i = 0; i < RISE_VIDEOS.length; i++) if (RISE_VIDEOS[i].id === id) return RISE_VIDEOS[i];
    return null;
  }

  /* ============================================================
     FEED (zakładka „Wideo")
     ============================================================ */
  function Feed(root) {
    var self = this;
    this.root = root;

    window.RISE_SOCIAL._feed = this;   // dostęp z panelu admina
    this.items = [];
    this.limit = 30;
    this.feedSeq = 0;
    this.feedHasMore = false;
    this.feedOffset = 0;
    this.studioAppended = false;
    this.admin = false;
    this.state = el('div', 'rs-state', 'Ładowanie…');
    this.wrap = el('div', 'rs-feed');
    this.plus = el('button', 'rs-plus', '＋');
    this.plus.title = 'Dodaj film, zdjęcie albo post';
    this.sheet = null;
    this.scope = 'all';
    this.profileOf = null;
    this.searchMode = false;
    this.searchQuery = '';
    this.searchSeq = 0;
    this.searchMoreAvailable = false;

    root.classList.add('rise-social-root');
    // przewijanie jak w TikToku — ustawiane wprost, bo bundel nadpisuje arkusz modułu
    root.style.overflowY = 'auto';
    root.style.overflowX = 'hidden';
    root.style.scrollSnapType = 'y mandatory';
    root.style.setProperty('-webkit-overflow-scrolling', 'touch');
    root.style.touchAction = 'pan-y';
    root.style.overscrollBehaviorY = 'contain';
    // pełny ekran: karty mają wysokość pola widzenia, zakładki wiszą NAD nimi,
    // a przewijanie przyciąga po jednej karcie (jak w TikToku)
    this.shadeTop = el('div', 'rs-topshade');
    this.top = el('div', 'rs-top');
    this.top.innerHTML =
      '<div class="rs-scopes">' +
        '<button class="on" data-scope="all">Wszystko</button>' +
        '<button data-scope="followed">Obserwowani</button>' +
        '<button data-scope="saved">Zapisane</button>' +
        '<button data-scope="live">LIVE</button>' +
      '</div>' +
      '<button type="button" class="rs-search-open" aria-label="Szukaj filmów" title="Szukaj filmów">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"></circle><path d="M15.5 15.5L21 21"></path></svg></button>' +
      '<div class="rs-search-bar" hidden><input class="rs-search-input" type="search" maxlength="100" autocomplete="off" placeholder="Szukaj filmów lub twórców" aria-label="Szukaj filmów lub twórców"><button type="button" class="rs-search-close" aria-label="Zamknij wyszukiwanie">✕</button></div>';
    this.searchInput = this.top.querySelector('.rs-search-input');
    this.top.querySelector('.rs-search-open').addEventListener('click', function () {
      self.searchMode = true; self.top.classList.add('rs-searching');
      self.top.querySelector('.rs-search-bar').hidden = false;
      self.searchInput.focus();
    });
    this.top.querySelector('.rs-search-close').addEventListener('click', function () {
      clearTimeout(self.searchTimer); self.searchSeq++; self.searchMode = false; self.searchQuery = ''; self.searchInput.value = '';
      self.top.classList.remove('rs-searching'); self.top.querySelector('.rs-search-bar').hidden = true;
      self.searchInput.blur(); self.load();
    });
    this.searchInput.addEventListener('input', function () {
      clearTimeout(self.searchTimer); var q = self.searchInput.value.trim();
      self.searchSeq++; self.searchQuery = q; self.searchMoreAvailable = false;
      if (!q) { self.items = []; self.render(); self.status(''); return; }
      var seq = self.searchSeq;
      self.searchTimer = setTimeout(function () { self.searchVideos(q, seq); }, 300);
    });
    root.appendChild(this.wrap);
    root.appendChild(this.shadeTop);
    root.appendChild(this.top);
    root.appendChild(this.plus);
    root.appendChild(this.state);
    this.liveSheet = null;

    Array.prototype.forEach.call(this.top.querySelectorAll('[data-scope]'), function (b) {
      b.addEventListener('click', function () {
        var sc = b.getAttribute('data-scope');
        Array.prototype.forEach.call(self.top.querySelectorAll('[data-scope]'), function (x) {
          x.classList.toggle('on', x === b);
        });
        if (sc === 'live') { self.openLive(); return; }
        self.scope = sc;
        self.profileOf = null;
        self.load();
      });
    });

    this.plus.addEventListener('click', function () { self.openComposer(); });

    /* Aplikacja ma w stylach `html,body{touch-action:none}`, co blokuje natywne
       przewijanie gestem w całym WebView. Dlatego przesuwamy karty sami:
       palec 1:1 przesuwa listę, po puszczeniu dociągamy do najbliższej karty. */
    this.setupSwipe(root);

    // autoodtwarzanie: gramy tylko film z karty, która jest na środku ekranu
    var ticking = false;
    this.activeIdx = -1;
    this.onScroll = function () {
      if (ticking) return;
      ticking = true;
      (window.requestAnimationFrame || function (f) { setTimeout(f, 16); })(function () {
        ticking = false;
        self.syncActive();
      });
    };
    root.addEventListener('scroll', this.onScroll, { passive: true });

    // po zmianie wysokości (obrót telefonu, schowanie klawiatury) wracamy do tej samej karty
    root.addEventListener('scroll', function () { self.scrollFixPending = false; }, { passive: true });

    this.syncHeight();
    var me = this;
    window.addEventListener('resize', function () { me.syncHeight(); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { me.syncHeight(); });

    rpc('my_admin_status', {}).then(function (r) {
      self.admin = !!(r && r.is_admin);
      self.load();
    }).catch(function () { self.load(); });
  }

  Feed.prototype.syncHeight = function () {
    // pełna wysokość ekranu: karta zajmuje całe pole widzenia, zakładki leżą na niej
    var h = this.root.clientHeight || 0;
    var vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 0;
    if (!h || h < 200) h = vh;
    if (h < 200) h = 400;
    if (Math.abs(h - (this.cardH || 0)) > 2) this.scrollFixPending = true;
    this.root.style.setProperty('--rs-vh', h + 'px');
    this.cardH = h;
    var cards = this.wrap.querySelectorAll('.rs-card');
    for (var i = 0; i < cards.length; i++) cards[i].style.height = h + 'px';
    var empty = this.wrap.querySelector('.rs-empty');
    if (empty) empty.style.height = h + 'px';
  };

  Feed.prototype.status = function (txt, isErr) {
    if (!txt) { this.state.textContent = ''; this.state.style.display = 'none'; return; }
    this.state.style.display = 'block';
    this.state.textContent = txt;
    this.state.className = 'rs-state' + (isErr ? ' err' : '');
  };

  Feed.prototype.load = function (silent) {
    var self = this;
    var seq = ++this.feedSeq;
    this.feedHasMore = false;
    this.studioAppended = false;
    if (!silent) this.status('Ładowanie…');
    var call = this.profileOf
      ? rpc('profile_posts', { p_user: this.profileOf, p_limit: this.limit, p_offset: 0 })
      : rpc('posts_feed', { p_limit: this.limit, p_offset: 0, p_scope: this.scope });
    return call.then(function (rows) {
      if (seq !== self.feedSeq || (self.searchMode && self.searchQuery)) return;
      self.items = rows || [];
      self.feedOffset = self.items.length;
      self.feedHasMore = self.items.length === self.limit;
      self.render();
      self.status(self.items.length ? '' : '');
      if (!self.items.length) {
        if (self.wrap.querySelector('.rs-card')) { self.status(''); return; }
        var msg = 'Wrzuć pierwszy film, zdjęcie albo post — kliknij złoty plus.';
        if (self.profileOf) msg = 'Ten profil nie ma jeszcze filmów.';
        else if (self.scope === 'followed') msg = 'Obserwuj profile, a ich filmy pojawią się tutaj.';
        else if (self.scope === 'saved') msg = 'Zapisz film przyciskiem 🔖, żeby wrócić do niego później.';
        var empty = el('div', 'rs-empty',
          '<div class="rs-empty-ico">🎬</div>' +
          '<h3>Tu jeszcze nic nie ma</h3><p>' + esc(msg) + '</p>');
        self.wrap.appendChild(empty);
      }
    }).catch(function (e) {
      // brak internetu/serwera nie może ukryć naszych filmów — one są w aplikacji
      if (seq !== self.feedSeq || (self.searchMode && self.searchQuery)) return;
      self.items = [];
      self.feedHasMore = false;
      self.render();
      self.status('Filmy z serwera niedostępne (' + e.message + ') — poniżej nasze filmy z aplikacji.', true);
    });
  };


  // Wyszukiwanie obejmuje wszystkie widoczne filmy na serwerze (nie tylko
  // aktualną stronę feedu); seq chroni przed spóźnionymi odpowiedziami.
  Feed.prototype.searchVideos = function (q, seq) {
    var self = this; if (!self.searchMode || seq !== self.searchSeq) return; self.status('Szukam…');
    rpc('search_videos', { p_query: q, p_limit: 20, p_offset: 0 }).then(function (rows) {
      if (!self.searchMode || seq !== self.searchSeq) return;
      self.items = rows || []; self.searchMoreAvailable = self.items.length === 20;
      self.render(); self.status('');
      if (!self.wrap.querySelector('.rs-card')) {
        self.wrap.appendChild(el('div','rs-empty','<div class="rs-empty-ico">⌕</div><h3>Brak wyników</h3><p>Spróbuj innego tytułu, opisu lub nazwy twórcy.</p>'));
        self.syncHeight();
      }
    }).catch(function () {
      if (!self.searchMode || seq !== self.searchSeq) return;
      self.items = []; self.searchMoreAvailable = false; self.render();
      self.status('Nie udało się wyszukać filmów. Sprawdź połączenie i spróbuj ponownie.', true);
    });
  };
  Feed.prototype.searchLoadMore = function () {
    var self=this, seq=self.searchSeq, q=self.searchQuery;
    if (!self.searchMoreAvailable || self.loadingMore || !q) return;
    self.loadingMore=true;
    rpc('search_videos',{p_query:q,p_limit:20,p_offset:self.items.length}).then(function(rows){
      self.loadingMore=false;
      if (!self.searchMode || seq!==self.searchSeq) return;
      rows=rows||[]; self.searchMoreAvailable=rows.length===20;
      rows.forEach(function(p){self.items.push(p);self.wrap.appendChild(self.card(p));});
      self.syncHeight(); if (self.applyOffset) self.applyOffset(self.offset||0);
    }).catch(function(){ self.loadingMore=false; if(self.searchMode && seq===self.searchSeq) self.status('Nie udało się wczytać kolejnych wyników.',true); });
  };

  /* ---------- przewijanie gestem (TikTok-style) ----------
     Aplikacja ma globalny `touchmove` z preventDefault, `touch-action:none` na html/body,
     a kontener zakładki bywa bez przepełnienia — dlatego NIE polegamy na natywnym scrollu.
     Przesuwamy listę transformacją: działa zawsze, niezależnie od CSS aplikacji. */
  Feed.prototype.setupSwipe = function (root) {
    var self = this;
    var startY = 0, startTop = 0, lastY = 0, lastT = 0, vel = 0, dragging = false;

    function cardH() {
      var c = self.wrap.querySelector('.rs-card');
      return (c && c.getBoundingClientRect().height) || self.cardH || 600;
    }
    function maxOffset() {
      var n = self.wrap.querySelectorAll('.rs-card').length;
      return Math.max(0, (n - 1) * cardH());
    }
    function apply(y) {
      self.offset = Math.max(0, Math.min(y, maxOffset()));
      self.wrap.style.transform = 'translate3d(0,' + (-self.offset) + 'px,0)';
    }
    function snapTo(idx, animate) {
      var target = Math.max(0, Math.min(idx, Math.round(maxOffset() / cardH()) || 0)) * cardH();
      if (animate === false) { self.wrap.style.transition = 'none'; apply(target); return; }
      self.wrap.style.transition = 'transform 260ms cubic-bezier(.22,.61,.36,1)';
      apply(target);
      clearTimeout(self._snapT);
      self._snapT = setTimeout(function () {
        self.wrap.style.transition = '';
        self.syncActive();
      }, 275);
      self.syncActive();
    }
    this.snapToCard = snapTo;
    this.applyOffset = apply;

    function begin(y) {
      dragging = true;
      self.wrap.style.transition = 'none';
      startY = lastY = y;
      startTop = self.offset || 0;
      lastT = Date.now(); vel = 0;
    }
    function move(y, ev) {
      if (!dragging) return;
      var now = Date.now();
      if (now - lastT > 0) vel = (lastY - y) / (now - lastT);
      lastY = y; lastT = now;
      if (ev) {
        if (ev.cancelable) { try { ev.preventDefault(); } catch (e) {} }
        if (ev.stopPropagation) { try { ev.stopPropagation(); } catch (e) {} }
      }
      apply(startTop + (startY - y));
    }
    function finish() {
      if (!dragging) return;
      dragging = false;
      var h = cardH();
      var dy = startY - lastY;                    // >0 = gest w górę = następny film
      var base = Math.round(startTop / h);
      var fast = Math.abs(vel) > 0.35;            // px/ms
      var walked = Math.abs(dy) > h * 0.18;       // ok. 18% ekranu, jak w TikToku
      var idx = (walked || fast) ? base + (dy >= 0 ? 1 : -1) : base;
      snapTo(idx);
    }

    // nasłuchy w fazie przechwytywania na window — zanim zrobi to kod aplikacji
    window.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      if (!root.contains(e.target)) return;
      if (e.target.closest && e.target.closest('.rs-top,.rs-video-progress,.rs-profile,.rs-single,.rs-creator')) return;
      begin(e.touches[0].clientY);
    }, { passive: true, capture: true });

    window.addEventListener('touchmove', function (e) {
      if (!dragging || e.touches.length !== 1) return;
      move(e.touches[0].clientY, e);
    }, { passive: false, capture: true });

    ['touchend', 'touchcancel'].forEach(function (t) {
      window.addEventListener(t, finish, { passive: true, capture: true });
    });

    // kółko myszy / strzałki (desktop i testy)
    var wheelT = null;
    root.addEventListener('wheel', function (e) {
      if (self.root.querySelector('.rs-profile,.rs-single,.rs-creator')) return;
      if (Math.abs(e.deltaY) < 6) return;
      e.preventDefault();
      var h = cardH();
      snapTo(Math.round((self.offset || 0) / h) + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });
    document.addEventListener('keydown', function (e) {
      if (!document.querySelector('.rise-social-root') || self.root.querySelector('.rs-profile,.rs-single,.rs-creator')) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      var h = cardH();
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); snapTo(Math.round((self.offset || 0) / h) + 1); }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); snapTo(Math.round((self.offset || 0) / h) - 1); }
    });
  };

  /* Wybiera kartę widoczną na ekranie: tylko jej film gra, reszta stoi.
     Działa też przy przewijaniu gestem — bez czekania na „snap". */
  Feed.prototype.syncActive = function () {
    // Zakryty feed nie może wznowić dźwięku podczas przeglądania profilu.
    if (this.root.querySelector('.rs-profile,.rs-single,.rs-creator')) return;
    var cards = this.wrap.querySelectorAll('.rs-card');
    if (!cards.length) return;
    var idx = Math.round((this.offset || 0) / (cards[0].getBoundingClientRect().height || 1));
    idx = Math.max(0, Math.min(idx, cards.length - 1));
    if (idx === this.activeIdx) {
      // i tak dopilnuj, żeby aktywna karta grała — chyba że użytkownik ją zatrzymał
      var av = cards[idx].querySelector('video');
      if (av && av.paused && !cards[idx].hasAttribute('data-userpaused')) {
        cards[idx].setAttribute('data-active', '1');
        av.play().catch(function () {});
      }
      return;
    }
    this.activeIdx = idx;
    var best = cards[idx];
    Array.prototype.forEach.call(cards, function (c) {
      if (c === best) c.setAttribute('data-active', '1');
      else c.removeAttribute('data-active');
      var v = c.querySelector('video');
      if (!v) return;
      if (c !== best) c.removeAttribute('data-userpaused');   // po powrocie film gra od nowa
      if (c === best) {
        if (c.hasAttribute('data-userpaused')) { try { v.pause(); } catch (e) {} return; }
        if (RA.pauseOthers) RA.pauseOthers('feed');   // muzyka/transmisja nie mogą grać jednocześnie
        v.muted = false;
        var pr = v.play();
        if (pr && pr.catch) pr.catch(function () {
          if (c.hasAttribute('data-userpaused') || !c.hasAttribute('data-active') || c.closest('.rise-social-root').querySelector('.rs-profile,.rs-single,.rs-creator')) return;
          v.muted = true; v.play().catch(function () {});
        });
      } else {
        try { v.pause(); } catch (e) {}
      }
    });
    // nasze filmy nie są postami — nie wysyłamy dla nich statystyk (serwer odrzucał id)
    if (!best.hasAttribute('data-studio')) this.markSeen(best.getAttribute('data-id'));
    if (idx >= cards.length - 3) { if (this.searchMode && this.searchQuery) this.searchLoadMore(); else if (!this.searchMode) this.loadMore(); }
  };

  /* zatrzymuje wszystkie filmy w zakładce Wideo (woła Muzyka / transmisja) */
  Feed.prototype.pauseAll = function (mark) {
    var vids = this.root ? this.root.querySelectorAll('.rs-feed video, .rs-single video') : [];
    Array.prototype.forEach.call(vids, function (v) {
      try { v.pause(); } catch (e) {}
      // mark === false: to tylko chwilowe wyciszenie (zmiana zakładki) — po powrocie
      // film może zagrać od nowa, bez dodatkowego dotknięcia
      if (mark === false) return;
      var card = v.closest('.rs-card');
      if (card) { card.classList.add('is-paused'); card.setAttribute('data-userpaused', '1'); }
    });
    if (this.activeIdx >= 0) this.activeIdx = -1;
  };

  // Pod nakładką zatrzymaj wszystko, ale oznacz tylko aktualny film jako
  // zatrzymany ręcznie: kolejne filmy nadal mogą się normalnie odtwarzać.
  Feed.prototype.pauseForOverlay = function () {
    var active = this.root.querySelectorAll('.rs-feed .rs-card[data-active], .rs-single .rs-card[data-active]');
    this.pauseAll(false);
    Array.prototype.forEach.call(active, function (card) {
      card.setAttribute('data-userpaused', '1');
      card.classList.add('is-paused');
    });
  };

  Feed.prototype.loadMore = function () {
    var self = this;
    if (this.loadingMore || !this.feedHasMore) return;
    this.loadingMore = true;
    var seq = this.feedSeq, off = this.feedOffset, pageSize = 30;
    var call = this.profileOf
      ? rpc('profile_posts', { p_user: this.profileOf, p_limit: pageSize, p_offset: off })
      : rpc('posts_feed', { p_limit: pageSize, p_offset: off, p_scope: this.scope });
    call.then(function (rows) {
      self.loadingMore = false;
      if (seq !== self.feedSeq || self.searchMode) return;
      rows = rows || [];
      self.feedOffset += rows.length;
      self.feedHasMore = rows.length === pageSize;
      var existing = {};
      self.items.forEach(function(p){existing[p.id] = true;});
      rows.forEach(function (p) {
        if (existing[p.id]) return;
        existing[p.id] = true; self.items.push(p); self.wrap.appendChild(self.card(p));
      });
      if (!self.feedHasMore) self.appendStudio();
      self.syncHeight();
      if (self.applyOffset) self.applyOffset(self.offset || 0);
    }).catch(function () {
      self.loadingMore = false;
      if (seq === self.feedSeq) self.status('Nie udało się wczytać kolejnych filmów. Spróbuj ponownie.', true);
    });
  };

  // Lokalne, starsze materiały zawsze po pełnej liście postów z serwera.
  Feed.prototype.appendStudio = function () {
    var self = this;
    if (this.studioAppended || this.profileOf || (this.scope !== 'all' && this.scope !== 'saved')) return;
    this.studioAppended = true;
    RISE_VIDEOS.forEach(function (v) {
      if (self.scope === 'saved' && !isStudioSaved(v.id)) return;
      self.wrap.appendChild(self.studioCard(v));
    });
  };

  Feed.prototype.markSeen = function (id) {
    if (!id || this['seen_' + id]) return;
    this['seen_' + id] = 1;
    rpc('post_view', { p_post: id }).catch(function () {});
  };

  Feed.prototype.render = function () {
    var self = this;
    this.wrap.innerHTML = '';
    this.activeIdx = -1;
    // Serwer sortuje według czasu publikacji, najnowsze jako pierwsze.
    this.items.forEach(function (p) { self.wrap.appendChild(self.card(p)); });
    this.studioAppended = false;
    if (this.searchMode) {
      RISE_VIDEOS.forEach(function (v) {
        if (!self.searchQuery) return;
        var normalize = function(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l'); };
        if (normalize(v.title + ' ' + v.caption + ' RT studios Rises Studio').indexOf(normalize(self.searchQuery)) >= 0) self.wrap.appendChild(self.studioCard(v));
      });
    } else if (!this.feedHasMore) this.appendStudio();
    this.offset = 0;
    this.wrap.style.transition = 'none';
    this.wrap.style.transform = 'translate3d(0,0,0)';
    this.syncHeight();
    setTimeout(function () { self.syncActive(); }, 60);
  };

  // Niezależne od emoji i ustawień fontów: ikony zawsze są widocznym SVG.
  var RS_BOOKMARK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-4-6 4z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  var RS_SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M19 14v5H5V5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var RS_PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
  var RS_PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

  /* ---------- pauza filmu (dotknięcie obrazu albo przycisk ⏸) -------------
     Działa i dla naszych filmów, i dla filmów z serwera. Karta zapamiętuje,
     że użytkownik zatrzymał film — autoodtwarzanie nie może tego odwracać. */
  function wireVideoPause(card) {
    var v = card.querySelector('video');
    if (!v) return;
    var btn = card.querySelector('[data-act="pause"]');
    // Ręczny suwak: własna obsługa dotyku nie uruchamia przewijania feedu ani pauzy.
    var progress = document.createElement('div');
    progress.className = 'rs-video-progress';
    progress.setAttribute('role', 'slider');
    progress.setAttribute('aria-label', 'Pozycja filmu');
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', '100');
    progress.setAttribute('tabindex', '0');
    var track=document.createElement('div'); track.className='rs-video-track';
    var fill=document.createElement('span'); var thumb=document.createElement('i');
    var time=document.createElement('output'); time.className='rs-video-time';
    track.appendChild(fill); track.appendChild(thumb);progress.appendChild(track);progress.appendChild(time);card.appendChild(progress);
    var seeking=false;
    function clock(t) { t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0'); }
    function updateProgress() {
      var duration=v.duration, now=v.currentTime;
      var usable=Number.isFinite(duration)&&duration>0;
      var ratio=usable&&Number.isFinite(now)?Math.min(1,Math.max(0,now/duration)):0;
      fill.style.transform='scaleX('+ratio+')';thumb.style.left=(ratio*100)+'%';
      time.textContent=clock(now)+' / '+(usable?clock(duration):'--:--');
      progress.setAttribute('aria-valuenow',String(Math.round(ratio*100)));
      progress.setAttribute('aria-valuetext',time.textContent);
      progress.setAttribute('aria-disabled',usable?'false':'true');
    }
    function seekAt(x) {
      var d=v.duration,r=track.getBoundingClientRect();
      if(!Number.isFinite(d)||d<=0||!r.width)return;
      try { v.currentTime=Math.max(0,Math.min(d,(x-r.left)/r.width*d)); } catch(e) {}
      updateProgress();
    }
    progress.addEventListener('touchstart',function(e){if(e.touches.length!==1)return;seeking=true;progress.classList.add('is-seeking');seekAt(e.touches[0].clientX);if(e.cancelable)e.preventDefault();e.stopPropagation();},{passive:false});
    progress.addEventListener('touchmove',function(e){if(!seeking||e.touches.length!==1)return;seekAt(e.touches[0].clientX);if(e.cancelable)e.preventDefault();e.stopPropagation();},{passive:false});
    function endSeek(e){if(!seeking)return;seeking=false;progress.classList.remove('is-seeking');if(e.cancelable)e.preventDefault();e.stopPropagation();}
    progress.addEventListener('touchend',endSeek,{passive:false});progress.addEventListener('touchcancel',endSeek,{passive:false});
    progress.addEventListener('click',function(e){e.stopPropagation();seekAt(e.clientX);});
    progress.addEventListener('keydown',function(e){if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;if(!Number.isFinite(v.duration)||v.duration<=0)return;e.preventDefault();e.stopPropagation();v.currentTime=e.key==='Home'?0:e.key==='End'?v.duration:Math.max(0,Math.min(v.duration,v.currentTime+(e.key==='ArrowRight'?5:-5)));updateProgress();});
    ['loadedmetadata','durationchange','timeupdate','seeked','emptied'].forEach(function(name){v.addEventListener(name,updateProgress);});
    updateProgress();

    function paint() {
      var paused = v.paused;
      card.classList.toggle('is-paused', paused);
      if (btn) {
        btn.innerHTML = paused ? RS_PLAY_ICON : RS_PAUSE_ICON;
        btn.setAttribute('aria-label', paused ? 'Odtwórz film' : 'Zatrzymaj film');
        btn.title = paused ? 'Odtwórz film' : 'Zatrzymaj film';
      }
    }
    function toggle(ev) {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      if (v.paused) {
        card.removeAttribute('data-userpaused');
        if (!card.hasAttribute('data-active')) { paint(); return; }
        v.play().catch(function () {});
      } else {
        card.setAttribute('data-userpaused', '1');
        try { v.pause(); } catch (e) {}
      }
      paint();
    }

    // dotknięcie/klik w obraz: pauza lub wznowienie (przyciski mają własne akcje)
    card.addEventListener('click', function (ev) {
      if (ev.target.closest && (ev.target.closest('[data-act]') || ev.target.closest('.rs-author') || ev.target.closest('.rs-video-progress'))) return;
      toggle(ev);
    });
    if (btn) btn.addEventListener('click', toggle);
    v.addEventListener('play', paint);
    v.addEventListener('pause', paint);
    v.addEventListener('ended', paint);
    paint();
  }

  /* karta filmu naszego studia — te same przyciski co zwykły post,
     ale plik leży lokalnie, więc nic nie idzie przez serwer */
  Feed.prototype.studioCard = function (v) {
    var self = this;
    var c = el('article', 'rs-card rs-card-studio');
    c.style.height = (this.cardH || 480) + 'px';
    c.style.minHeight = (this.cardH || 480) + 'px';
    c.setAttribute('data-id', v.id);
    c.setAttribute('data-kind', 'video');
    c.setAttribute('data-studio', '1');
    c.innerHTML =
      '<video class="rs-media" src="' + esc(v.clip) + '" playsinline loop muted preload="metadata"></video>' +
      '<div class="rs-shade"></div>' +
      '<button class="rs-pause-center" data-act="pause" aria-label="Odtwórz film" title="Odtwórz film">▶</button>' +
      '<div class="rs-meta">' +
        '<div class="rs-author rs-open-profile" role="button" tabindex="0" aria-label="Otwórz profil RT studios">' +
          '<span class="rs-ava">R</span><b>RT studios</b>' +
          '<span class="rs-badge">NASZE</span>' +
          '<span class="rs-dot">·</span><span class="rs-when">film w aplikacji</span>' +
        '</div>' +
        '<p class="rs-caption">' + esc(v.caption) + '</p>' +
        '<div class="rs-row">' +
          '<span class="rs-views rs-studio-len">▶ ' + v.len + ' s · 720×1280</span>' +
          '<button class="rs-save' + (isStudioSaved(v.id) ? ' on' : '') + '" data-act="ssave" title="Zapisz film">' +
            RS_BOOKMARK_ICON + '</button>' +
          '<button class="rs-share" data-act="sshare" title="Udostępnij" aria-label="Udostępnij">' + RS_SHARE_ICON + '</button>' +
        '</div>' +
      '</div>';

    c.addEventListener('play', function (e) {
      var vid = e.target;
      if (vid && vid.tagName === 'VIDEO' && (!c.hasAttribute('data-active') || (self.wrap.contains(c) && self.root.querySelector('.rs-profile,.rs-single,.rs-creator')))) {
        try { vid.pause(); } catch (err) {}
      }
    }, true);

    wireVideoPause(c);
    var studioAuthor = c.querySelector('.rs-open-profile');
    function openStudioProfile(e) { e.stopPropagation(); self.openProfile('ccfbbdf3-27f9-484a-b584-07453de6ecf1'); }
    studioAuthor.addEventListener('click', openStudioProfile);
    studioAuthor.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openStudioProfile(e); }
    });

    var svBtn = c.querySelector('[data-act="ssave"]');
    svBtn.addEventListener('click', function () {
      var now = !isStudioSaved(v.id);
      setStudioSaved(v.id, now);
      svBtn.classList.toggle('on', now);
      svBtn.setAttribute('aria-pressed', String(now));
    });

    var shBtn = c.querySelector('[data-act="sshare"]');
    shBtn.addEventListener('click', function () {
      var url = (location.origin && location.protocol.indexOf('http') === 0 ? location.origin : 'https://rt-netscope.surge.sh')
        + '/web/' + v.clip;
      if (navigator.share) {
        navigator.share({ title: 'Rises — ' + v.title, text: v.caption, url: url }).catch(function () {});
        return;
      }
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function () { self.status('Link skopiowany.'); setTimeout(function () { self.status(''); }, 1600); })
          .catch(function () { self.status('Link: ' + url); });
      } else {
        self.status('Link: ' + url);
      }
    });
    return c;
  };

  // Timed text is public along with the post; it is rendered as text, never HTML.
  function parseCreatorSrt(value) {
    var raw=String(value || '').replace(/\r\n?/g,'\n').trim();
    if (!raw) return [];
    if (raw.length > 12000) throw new Error('Napisy są za długie (maksymalnie 12 000 znaków).');
    var blocks=raw.split(/\n\s*\n/), out=[], previous=0;
    if(blocks.length>100) throw new Error('Maksymalnie 100 fragmentów napisów.');
    function sec(t) {var m=t.match(/^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})$/);if(!m || +m[2]>59 || +m[3]>59)return NaN;return +m[1]*3600 + +m[2]*60 + +m[3] + +m[4]/1000;}
    blocks.forEach(function(block,i){
      var lines=block.trim().split('\n'); if(/^\d+$/.test(lines[0]))lines.shift();
      var range=(lines.shift() || '').match(/^\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*$/);
      var start=range ? sec(range[1]):NaN,end=range ? sec(range[2]):NaN,text=lines.join('\n').trim();
      if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||start<previous||!text||text.length>500)throw new Error('Popraw format lub czas napisu nr '+(i+1)+'. Fragmenty nie mogą na siebie nachodzić.');
      previous=end;out.push({start:start,end:end,text:text});
    });
    return out;
  }
  function readCreatorCaptions(id) {
    return fetch(SB+'/rest/v1/posts?select=captions_srt&id=eq.'+encodeURIComponent(id),{headers:{apikey:KEY,Authorization:'Bearer '+(token()||KEY)}})
      .then(function(r){if(!r.ok)throw new Error('Nie udało się wczytać napisów.');return r.json();})
      .then(function(rows){if(!Array.isArray(rows)||!rows.length)throw new Error('Nie znaleziono publikacji.');return rows[0].captions_srt || '';});
  }
  function attachCreatorCaptions(card,p) {
    var video=card.querySelector('video');if(!video)return;
    var overlay=document.createElement('div');overlay.className='rs-video-subtitles';overlay.setAttribute('aria-live','off');
    overlay.style.cssText='position:absolute;z-index:4;left:10%;right:10%;bottom:36%;text-align:center;white-space:pre-line;overflow-wrap:anywhere;pointer-events:none;color:white;font:600 15px/1.35 system-ui,sans-serif;text-shadow:0 1px 3px black,0 0 5px black;';
    card.appendChild(overlay);
    var cues=[], requested=false;
    function draw(){var now=video.currentTime || 0, text='';for(var i=0;i<cues.length;i++)if(now>=cues[i].start&&now<cues[i].end){text=cues[i].text;break;}if(overlay.textContent!==text)overlay.textContent=text;}
    video.addEventListener('play',function(){
      if(requested)return;requested=true;
      readCreatorCaptions(p.id).then(function(s){try{cues=parseCreatorSrt(s);draw();}catch(_){}}).catch(function(){requested=false;});
    });
    video.addEventListener('timeupdate',draw);video.addEventListener('seeked',draw);
  }

  Feed.prototype.card = function (p) {
    var self = this;
    var mine = !!p.mine;
    var canDelete = mine || this.admin;
    var c = el('article', 'rs-card');
    c.style.height = (this.cardH || 480) + 'px';
    c.style.minHeight = (this.cardH || 480) + 'px';
    c.setAttribute('data-id', p.id);
    c.setAttribute('data-kind', p.kind);

    var media = '';
    if (p.kind === 'video' && p.media_url) {
      media = '<video class="rs-media" src="' + esc(p.media_url) + '" ' +
        (p.thumb_url ? 'poster="' + esc(p.thumb_url) + '" ' : '') +
        'playsinline loop muted preload="metadata"></video>';
    } else if (p.kind === 'photo' && p.media_url) {
      media = '<img class="rs-media" src="' + esc(p.media_url) + '" alt="" loading="lazy">';
    } else {
      media = '<div class="rs-textcard"><p>' + esc(p.body || '') + '</p></div>';
    }

    c.innerHTML =
      media +
      '<div class="rs-shade"></div>' +
      (p.kind === 'video' && p.media_url
        ? '<button class="rs-pause-center" data-act="pause" aria-label="Odtwórz film" title="Odtwórz film">▶</button>'
        : '') +
      '<div class="rs-meta">' +
        '<div class="rs-author rs-open-profile" data-user="' + esc(p.author_id || '') + '">' +
          '<span class="rs-ava">' + esc((p.author_name || '?').slice(0, 1).toUpperCase()) + '</span>' +
          '<b>' + esc(p.author_name || 'użytkownik') + '</b>' +
          (p.is_admin_author ? '<span class="rs-badge">ADMIN</span>' : '') +
          '<span class="rs-dot">·</span><span class="rs-when">' + esc(timeAgo(p.created_at)) + '</span>' +
        '</div>' +
        (p.kind !== 'text' && p.body ? '<p class="rs-caption">' + esc(p.body) + '</p>' : '') +
        '<div class="rs-row">' +
          '<button class="rs-like' + (p.liked ? ' on' : '') + '" data-act="like">' +
            '<span class="rs-heart">' + (p.liked ? '♥' : '♡') + '</span>' +
            '<span class="rs-likes">' + nfmt(p.likes) + '</span>' +
          '</button>' +
          '<button class="rs-cbtn" data-act="comments">' +
            '<span>💬</span><span class="rs-cnum">' + nfmt(p.comments || 0) + '</span>' +
          '</button>' +
          '<span class="rs-views">▶ ' + nfmt(p.views) + '</span>' +
          '<button class="rs-save' + (p.saved ? ' on' : '') + '" data-act="save" title="Zapisz film">' +
            RS_BOOKMARK_ICON +
          '</button>' +
          '<button class="rs-share" data-act="share" title="Udostępnij" aria-label="Udostępnij">' + RS_SHARE_ICON + '</button>' +
          (canDelete ? '<button class="rs-more" data-act="menu">⋯</button>' : '') +
        '</div>' +
      '</div>';

    if (p.kind === 'video' && p.media_url) { wireVideoPause(c); attachCreatorCaptions(c,p); }

    // strażnik: każdy film spoza aktualnej karty natychmiast się zatrzymuje
    // (delegacja + faza przechwytywania, więc łapie też filmy dodane później)
    c.addEventListener('play', function (e) {
      var v = e.target;
      if (v && v.tagName === 'VIDEO' && (!c.hasAttribute('data-active') || (self.wrap.contains(c) && self.root.querySelector('.rs-profile,.rs-single,.rs-creator')))) {
        try { v.pause(); } catch (err) {}
      }
    }, true);

    var likeBtn = c.querySelector('[data-act="like"]');
    likeBtn.addEventListener('click', function () {
      var on = likeBtn.classList.contains('on');
      var call = on ? rpc('post_unlike', { p_post: p.id }) : rpc('post_like', { p_post: p.id });
      likeBtn.classList.toggle('on', !on);
      likeBtn.querySelector('.rs-heart').textContent = on ? '♡' : '♥';
      call.then(function (r) {
        if (r && typeof r.likes === 'number') {
          likeBtn.querySelector('.rs-likes').textContent = nfmt(r.likes);
          p.likes = r.likes; p.liked = !on;
        }
      }).catch(function () {
        likeBtn.classList.toggle('on', on);
        likeBtn.querySelector('.rs-heart').textContent = on ? '♥' : '♡';
      });
    });

    var cbtn = c.querySelector('[data-act="comments"]');
    if (cbtn) {
      cbtn.addEventListener('click', function () {
        self.comments(p, cbtn.querySelector('.rs-cnum'));
      });
    }

    var profBtn = c.querySelector('.rs-open-profile');
    if (profBtn) {
      profBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var uid = profBtn.getAttribute('data-user');
        if (uid) self.openProfile(uid);
      });
    }

    var saveBtn = c.querySelector('[data-act="save"]');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        rpc('save_toggle', { p_post: p.id }).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.error) || 'Nie udało się zapisać.');
          p.saved = r.saved;
          saveBtn.classList.toggle('on', !!r.saved);
          saveBtn.setAttribute('aria-pressed', String(!!r.saved));
          if (self.scope === 'saved' && !r.saved) { c.remove(); }
        }).catch(function (e) { alert(safeMsg(e)); });
      });
    }

    var shareBtn = c.querySelector('[data-act="share"]');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        var url = p.media_url || (SB + '/storage/v1/object/public/posts-media/');
        if (navigator.share) {
          navigator.share({
            title: 'Rises — film od ' + (p.author_name || 'użytkownika'),
            text: (p.body || 'Zobacz film w Rises').slice(0, 200),
            url: url
          }).catch(function () { self.shareSheet(p); });
        } else {
          self.shareSheet(p);
        }
      });
    }

    var menuBtn = c.querySelector('[data-act="menu"]');
    if (menuBtn) {
      menuBtn.addEventListener('click', function () { self.menu(p, c); });
    }

    // obserwator nie jest już potrzebny — aktywną kartę wybiera syncActive()
    return c;
  };

  Feed.prototype.menu = function (p, card) {
    var self = this;
    var old = this.root.querySelector('.rs-menu');
    if (old) old.remove();
    var m = el('div', 'rs-menu');
    var opts = [];
    if (p.mine) opts.push(['del', 'Usuń post']);
    if (this.admin) {
      opts.push(['hide', 'Ukryj w feedzie']);
      opts.push(['del', 'Usuń jako admin']);
    }
    opts.forEach(function (o) {
      var b = el('button', '', o[1]);
      b.addEventListener('click', function () {
        m.remove();
        if (o[0] === 'del') {
          if (!confirm('Usunąć ten post?')) return;
          rpc('post_delete', { p_post: p.id }).then(function (r) {
            if (r && r.ok) { card.remove(); } else { alert('Nie udało się usunąć posta.'); }
          }).catch(function (e) { alert(safeMsg(e, 'Błąd')); });
        } else {
          rpc('admin_hide_post', { p_post: p.id, p_hidden: true }).then(function () {
            card.remove();
          }).catch(function (e) { alert(safeMsg(e, 'Błąd')); });
        }
      });
      m.appendChild(b);
    });
    if (!opts.length) return;
    var close = el('button', 'rs-menu-x', '✕');
    close.addEventListener('click', function () { m.remove(); });
    m.appendChild(close);
    card.appendChild(m);
  };

  /* ---------- komentarze ---------- */
  Feed.prototype.comments = function (p, counterNode) {
    var self = this;
    var old = this.root.querySelector('.rs-csheet');
    if (old) old.remove();

    var sh = el('div', 'rs-csheet');
    sh.innerHTML =
      '<div class="rs-cbox">' +
        '<div class="rs-chead"><b>Komentarze</b><button class="rs-x" data-a="close">\u2715</button></div>' +
        '<div class="rs-clist"><div class="rs-cempty">Ładowanie…</div></div>' +
        '<div class="rs-cinput">' +
          '<input type="text" maxlength="500" placeholder="Napisz komentarz…">' +
          '<button class="rs-csend">Wyślij</button>' +
        '</div>' +
      '</div>';
    this.root.appendChild(sh);
    var cShut = function () { if (sh.parentNode) sh.remove(); unbindLayer(cShut); };
    pushLayer(cShut);

    var list = sh.querySelector('.rs-clist');
    var input = sh.querySelector('.rs-cinput input');
    var send = sh.querySelector('.rs-csend');
    var closeBtn = sh.querySelector('[data-a="close"]');

    function close() { sh.remove(); }
    closeBtn.addEventListener('click', close);
    sh.addEventListener('click', function (e) { if (e.target === sh) close(); });

    function paint(rows) {
      if (!rows.length) {
        list.innerHTML = '<div class="rs-cempty">Brak komentarzy — bądź pierwszy.</div>';
        return;
      }
      list.innerHTML = rows.map(function (c) {
        return '<div class="rs-crow" data-id="' + esc(c.id) + '">' +
          '<span class="rs-cava">' + esc((c.author_name || '?').slice(0, 1).toUpperCase()) + '</span>' +
          '<div class="rs-cbody"><div class="rs-cmeta"><b>' + esc(c.author_name || 'użytkownik') + '</b>' +
          (c.is_admin_author ? ' <span class="rs-badge">ADMIN</span>' : '') +
          '<span class="rs-dot">·</span><span class="rs-when">' + esc(timeAgo(c.created_at)) + '</span>' +
          (c.mine ? '<button class="rs-cdel" data-del="' + esc(c.id) + '">usuń</button>' : '') +
          '</div><p>' + esc(c.body) + '</p></div></div>';
      }).join('');
      Array.prototype.forEach.call(list.querySelectorAll('[data-del]'), function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-del');
          rpc('post_comment_delete', { p_comment: id }).then(function () {
            load();
          }).catch(function (e) { alert(safeMsg(e, 'Nie udało się usunąć')); });
        });
      });
      list.scrollTop = list.scrollHeight;
    }

    function load() {
      rpc('post_comments_list', { p_post: p.id }).then(function (rows) {
        paint(rows || []);
        if (counterNode && rows) counterNode.textContent = nfmt(rows.length);
      }).catch(function (e) {
        list.innerHTML = '<div class="rs-cempty">Błąd: ' + esc(e.message) + '</div>';
      });
    }

    function add() {
      var txt = (input.value || '').trim();
      if (!txt) return;
      send.disabled = true;
      rpc('post_comment_add', { p_post: p.id, p_body: txt }).then(function (r) {
        input.value = '';
        send.disabled = false;
        if (counterNode && r && typeof r.count === 'number') counterNode.textContent = nfmt(r.count);
        load();
      }).catch(function (e) {
        send.disabled = false;
        alert(safeMsg(e, 'Nie udało się dodać komentarza'));
      });
    }

    send.addEventListener('click', add);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    load();
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 250);
  };

  /* ---------- kompozytor: film / zdjęcie / post ---------- */
  /* ============================================================
     ZAPRASZANIE GOŚCI do transmisji (v2.82.0)
     * link do transmisji (kopiowanie / systemowe udostępnianie),
     * kod zaproszenia (8 znaków) — wystarczy podyktować,
     * wysłanie zaproszenia na czacie Rises znajomym: obserwowanym,
       obserwującym i osobom z ostatnich rozmów.
     ============================================================ */
  function inviteLink(streamId) {
    // link musi działać u gościa: zawsze prowadzimy do publicznej wersji aplikacji,
    // chyba że sami jesteśmy na niej (wtedy zostaje bieżący adres)
    var base = 'https://rt-netscope.surge.sh/web/';
    try {
      if (/rises-messenger\.surge\.sh$/.test(location.hostname)) {
        base = location.origin + location.pathname.replace(/index\.html$/, '');
      }
    } catch (e) {}
    return base + '#live=' + streamId;
  }
  function inviteCode(streamId) {
    return String(streamId || '').replace(/-/g, '').slice(0, 8).toUpperCase();
  }
  /* kod → id transmisji (szukamy wśród aktywnych) */
  function findByCode(code, cb) {
    rpc('live_list', { p_limit: 30 }).then(function (r) {
      var rows = (r && r.streams) || [];
      var hit = null;
      for (var i = 0; i < rows.length; i++) {
        if (inviteCode(rows[i].id) === String(code || '').toUpperCase()) { hit = rows[i]; break; }
      }
      cb(hit);
    }).catch(function () { cb(null); });
  }

  /* lista osób, którym można wysłać zaproszenie */
  function inviteAudience(cb) {
    var me = myId();
    var out = {}, list = [];
    function add(id, name, why) {
      if (!id || id === me || out[id]) return;
      out[id] = 1;
      list.push({ id: id, name: name || 'użytkownik', why: why });
    }
    var follows = fetch(SB + '/rest/v1/profile_follows?select=following_id', { headers: { apikey: KEY, Authorization: 'Bearer ' + token() } })
      .then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    var followers = fetch(SB + '/rest/v1/profile_follows?select=follower_id', { headers: { apikey: KEY, Authorization: 'Bearer ' + token() } })
      .then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    var recent = fetch(SB + '/rest/v1/messages?select=sender_id,receiver_id&order=created_at.desc&limit=200',
      { headers: { apikey: KEY, Authorization: 'Bearer ' + token() } })
      .then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });

    Promise.all([follows, followers, recent]).then(function (res) {
      var ids = {};
      (res[0] || []).forEach(function (x) { if (x.following_id) ids[x.following_id] = 'Obserwujesz'; });
      (res[1] || []).forEach(function (x) { if (x.follower_id && !ids[x.follower_id]) ids[x.follower_id] = 'Obserwuje Cię'; });
      (res[2] || []).forEach(function (m) {
        var other = m.sender_id === me ? m.receiver_id : m.sender_id;
        if (other && !ids[other]) ids[other] = 'Ostatnia rozmowa';
      });
      var keys = Object.keys(ids);
      if (!keys.length) { cb([]); return; }
      fetch(SB + '/rest/v1/profiles?select=id,username&id=in.(' + keys.join(',') + ')',
        { headers: { apikey: KEY, Authorization: 'Bearer ' + token() } })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (rows) {
          (rows || []).forEach(function (p) { add(p.id, p.username, ids[p.id]); });
          cb(list);
        }).catch(function () { cb(list); });
    });
  }

  Feed.prototype.inviteSheet = function (streamId, title) {
    var self = this;
    var hostName = '';
    var old = this.root.querySelector('.rs-invite');
    if (old) old.remove();
    var sh = el('div', 'rs-sheet rs-invite');
    var link = inviteLink(streamId);
    var code = inviteCode(streamId);
    sh.innerHTML =
      '<div class="rs-sheet-box">' +
        '<div class="rs-sheet-head"><b>Zaproś gości</b><button class="rs-x" data-a="close">✕</button></div>' +
        '<p class="rs-invite-lead">Wyślij zaproszenie znajomym — dostaną je na czacie w Rises i dołączą jednym dotknięciem.</p>' +
        '<div class="rs-invite-block">' +
          '<div class="rs-invite-label">Link do transmisji</div>' +
          '<div class="rs-invite-link"><span>' + esc(link) + '</span></div>' +
          '<div class="rs-invite-btns">' +
            '<button class="rs-invite-btn" data-a="copy">📋 Kopiuj link</button>' +
            '<button class="rs-invite-btn" data-a="share">📤 Udostępnij</button>' +
          '</div>' +
        '</div>' +
        '<div class="rs-invite-block">' +
          '<div class="rs-invite-label">Kod zaproszenia — podyktuj przez telefon</div>' +
          '<div class="rs-invite-code">' + esc(code) + '</div>' +
        '</div>' +
        '<div class="rs-invite-block">' +
          '<div class="rs-invite-label">Wyślij na czacie</div>' +
          '<div class="rs-invite-people"><div class="rs-cempty">Ładowanie znajomych…</div></div>' +
        '</div>' +
        '<div class="rs-sheet-msg"></div>' +
      '</div>';
    this.root.appendChild(sh);
    var shut = function () { if (sh.parentNode) sh.remove(); unbindLayer(shut); };
    pushLayer(shut);
    sh.querySelector('[data-a="close"]').addEventListener('click', shut);
    var msg = sh.querySelector('.rs-sheet-msg');

    sh.querySelector('[data-a="copy"]').addEventListener('click', function () {
      var done = function () { msg.textContent = 'Link skopiowany — wklej go gdziekolwiek.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done).catch(function () { msg.textContent = link; });
      } else { msg.textContent = link; }
    });
    sh.querySelector('[data-a="share"]').addEventListener('click', function () {
      var text = 'Dołącz do mojej transmisji w Rises: ' + (title || 'LIVE');
      if (navigator.share) { navigator.share({ title: 'Rises LIVE', text: text, url: link }).catch(function () {}); return; }
      msg.textContent = link;
    });

    var people = sh.querySelector('.rs-invite-people');
    // „wyślij do siebie” — przydatne, gdy chcesz sprawdzić podgląd na drugim urządzeniu
    var meRow = [{ id: myId(), name: (myEmail() || 'ja') + ' (Ty)', why: 'test / drugie urządzenie' }];
    inviteAudience(function (list) { paintPeople(meRow.concat(list || [])); });
    function paintPeople(list) {
      if (!list.length) {
        people.innerHTML = '<div class="rs-cempty">Brak znajomych do zaproszenia. Skopiuj link i wyślij go sam.</div>';
        return;
      }
      people.innerHTML = list.map(function (u) {
        return '<button class="rs-invite-person" data-u="' + esc(u.id) + '" data-n="' + esc(u.name) + '">' +
          '<span class="rs-invite-ava">' + esc((u.name || '?').slice(0, 1).toUpperCase()) + '</span>' +
          '<span class="rs-invite-who"><b>' + esc(u.name) + '</b><small>' + esc(u.why) + '</small></span>' +
          '<span class="rs-invite-send">Zaproś</span></button>';
      }).join('');
      Array.prototype.forEach.call(people.querySelectorAll('[data-u]'), function (b) {
        b.addEventListener('click', function () {
          var to = b.getAttribute('data-u');
          var who = b.getAttribute('data-n');
          b.disabled = true;
          b.querySelector('.rs-invite-send').textContent = 'Wysyłam…';
          sendInvite(to, streamId, title).then(function () {
            b.classList.add('sent');
            b.querySelector('.rs-invite-send').textContent = '✓ Wysłano';
          }).catch(function (e) {
            b.disabled = false;
            b.querySelector('.rs-invite-send').textContent = 'Zaproś';
            msg.textContent = 'Nie udało się wysłać zaproszenia do ' + (who || 'tej osoby') + ': ' + (e.message || 'błąd');
          });
        });
      });
    }
    return sh;
  };

  /* bezpośrednia wiadomość przez Realtime (kanał czatu Rises) */
  function sendInvite(to, streamId, title) {
    var link = inviteLink(streamId);
    var body = '🔴 Zapraszam do mojej transmisji w Rises: ' + (title || 'LIVE') + '\n' + link +
      '\nKod: ' + inviteCode(streamId);

    // 1) zapisujemy wiadomość w bazie — zaproszenie zostaje na czacie, nawet gdy ktoś był offline
    var save = fetch(SB + '/rest/v1/messages', {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({
        sender_id: myId(), receiver_id: to,
        text: body, type: 'text'
      })
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error('Zapis zaproszenia: ' + t.slice(0, 120)); });
    });

    return save.then(function () { return true; })
      .catch(function () { /* brak uprawnień do tabeli? i tak wyślemy na żywo */ return false; })
      .then(function (saved) { return sendInviteLive(to, body).then(function () { return saved; }); });
  }

  /* wysyłka „na żywo” kanałem czatu (gdy odbiorca ma otwartą rozmowę) */
  function sendInviteLive(to, body) {
    return new Promise(function (resolve) {
      var ch = new LiveChannel('chat_' + [myId(), to].sort().join('_'), {
        onReady: function () {
          ch.send('message', {
            to: to, from: myId(), fromName: myEmail(), text: body,
            message: { text: body, created_at: new Date().toISOString(), type: 'text', extension: 'text' }
          });
          setTimeout(function () { try { ch.close(); } catch (e) {} resolve(true); }, 700);
        }
      });
      setTimeout(function () { try { ch.close(); } catch (e) {} resolve(true); }, 4000);
    });
  }

  /* Real-time, on-device video trim. The resulting WebM is not auto-published. */
  async function creatorTrimFile(file, start, end, onProgress, signal, musicFile) {
    if (!window.MediaRecorder || !HTMLVideoElement.prototype.captureStream || !window.ysFixWebmDuration)
      throw new Error('Przycinanie nie jest obsługiwane na tym urządzeniu.');
    if (!file || !file.type.startsWith('video/') || file.size > 50 * 1024 * 1024) throw new Error('Wybierz film do 50 MB.');
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end - start > 60)
      throw new Error('Wybierz fragment od 1 do 60 sekund.');
    if (end - start < 1) throw new Error('Fragment musi mieć co najmniej 1 sekundę.');
    if (document.visibilityState !== 'visible') throw new Error('Pozostaw aplikację otwartą podczas eksportu.');
    var type = ['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/webm'].find(function(t){return MediaRecorder.isTypeSupported(t);});
    if (!type) throw new Error('Brak zgodnego formatu nagrywania na urządzeniu.');
    if (musicFile && (!musicFile.type.startsWith('audio/') || musicFile.size > 20 * 1024 * 1024)) throw new Error('Wybierz plik audio do 20 MB.');
    var v = document.createElement('video'), url = URL.createObjectURL(file), stream = null, recorder = null, timer = null;
    var rawStream = null, audioCtx = null, music = null, musicUrl = null;
    v.playsInline = true; v.setAttribute('playsinline','');
    v.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:0;bottom:0;';
    document.body.appendChild(v);
    function waitFor(event) {
      return new Promise(function(resolve,reject){
        var to = setTimeout(function(){finish(new Error('Nie udało się otworzyć filmu.'));},15000);
        function finish(err) { clearTimeout(to); v.removeEventListener(event,ok); v.removeEventListener('error',bad); if(signal)signal.removeEventListener('abort',aborted); err ? reject(err) : resolve(); }
        function ok(){finish();} function bad(){finish(new Error('Nie udało się odczytać filmu.'));} function aborted(){finish(new Error('Eksport anulowany.'));}
        v.addEventListener(event,ok,{once:true}); v.addEventListener('error',bad,{once:true}); if(signal)signal.addEventListener('abort',aborted,{once:true});
      });
    }
    function awaitOp(operation, seconds) {
      return new Promise(function(resolve,reject){
        var done=false, to=setTimeout(function(){finish(new Error('Nie udało się uruchomić eksportu.'));},seconds*1000);
        function finish(err,value){if(done)return;done=true;clearTimeout(to);if(signal)signal.removeEventListener('abort',aborted);err?reject(err):resolve(value);}
        function aborted(){finish(new Error('Eksport anulowany.'));}
        if(signal){if(signal.aborted)return aborted();signal.addEventListener('abort',aborted,{once:true});}
        Promise.resolve(operation).then(function(v){finish(null,v);},function(e){finish(e);});
      });
    }
    try {
      var metadata = waitFor('loadedmetadata'); v.src = url; v.load(); await metadata;
      if (signal && signal.aborted) throw new Error('Eksport anulowany.');
      if (!Number.isFinite(v.duration) || end > v.duration + 0.01) throw new Error('Koniec wykracza poza długość filmu.');
      if (start > 0.001) { var seek = waitFor('seeked'); v.currentTime = start; await seek; }
      rawStream = v.captureStream(); stream = rawStream;
      if (!stream.getVideoTracks().length) throw new Error('Nie można nagrać obrazu na tym urządzeniu.');
      if (musicFile) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) throw new Error('Miksowanie muzyki nie jest obsługiwane na tym urządzeniu.');
        audioCtx = new AC();
        var dest = audioCtx.createMediaStreamDestination();
        if (rawStream.getAudioTracks().length) {
          var original = audioCtx.createMediaStreamSource(new MediaStream(rawStream.getAudioTracks()));
          var originalGain = audioCtx.createGain(); originalGain.gain.value = 0.75; original.connect(originalGain).connect(dest);
        }
        music = document.createElement('audio'); music.loop = true; music.preload = 'auto';
        musicUrl = URL.createObjectURL(musicFile); music.src = musicUrl;
        var musicSource = audioCtx.createMediaElementSource(music), musicGain = audioCtx.createGain();
        musicGain.gain.value = 0.4; musicSource.connect(musicGain).connect(dest);
        await awaitOp(audioCtx.resume(),15);
        if (audioCtx.state !== 'running') throw new Error('Nie udało się uruchomić miksowania muzyki.');
        stream = new MediaStream([rawStream.getVideoTracks()[0], dest.stream.getAudioTracks()[0]]);
      }
      if (signal && signal.aborted) throw new Error('Eksport anulowany.');
      recorder = new MediaRecorder(stream, {mimeType:type,videoBitsPerSecond:2500000,audioBitsPerSecond:128000});
      var chunks = [], recordError = null;
      recorder.ondataavailable = function(e){if(e.data && e.data.size)chunks.push(e.data);};
      recorder.onerror = function(){recordError = new Error('Nie udało się zakodować filmu.');};
      var stopped = new Promise(function(resolve){recorder.addEventListener('stop',resolve,{once:true});});
      if(document.visibilityState !== 'visible')throw new Error('Pozostaw aplikację otwartą podczas eksportu.');
      recorder.start(500); await awaitOp(Promise.all(music ? [v.play(), music.play()] : [v.play()]),15);
      await new Promise(function(resolve,reject){
        function clean(){clearInterval(timer);timer=null;document.removeEventListener('visibilitychange',onVisibility);if(signal)signal.removeEventListener('abort',onAbort);}
        function fail(err){clean();reject(err);} function onAbort(){fail(new Error('Eksport anulowany.'));}
        function onVisibility(){if(document.visibilityState !== 'visible')fail(new Error('Eksport przerwany. Pozostaw aplikację otwartą.'));}
        if(signal)signal.addEventListener('abort',onAbort,{once:true}); document.addEventListener('visibilitychange',onVisibility);
        var last = v.currentTime, lastChange = Date.now();
        timer=setInterval(function(){
          if(recordError)return fail(recordError);
          if (v.currentTime > last + 0.01) {last=v.currentTime;lastChange=Date.now();}
          if (Date.now()-lastChange > 15000) return fail(new Error('Odtwarzanie zatrzymało się podczas eksportu.'));
          if(onProgress)onProgress(Math.min(100,Math.max(0,(v.currentTime-start)/(end-start)*100)));
          if(v.currentTime >= end - 0.02 || v.ended) {clean();resolve();}
        },30);
      });
      v.pause(); if(music)music.pause(); recorder.stop(); await stopped;
      if (recordError || !chunks.length) throw new Error('Nie udało się zakodować filmu.');
      var fixed = await window.ysFixWebmDuration(new Blob(chunks,{type:'video/webm'}), (end-start)*1000, {logger:false});
      if (!fixed.size || fixed.size > 50 * 1024 * 1024) throw new Error('Wynik jest pusty lub przekracza limit 50 MB.');
      return new File([fixed], 'przyciety-film.webm', {type:'video/webm'});
    } finally {
      if(timer)clearInterval(timer); try{v.pause();}catch(_){}
      if(recorder && recorder.state !== 'inactive')try{recorder.stop();}catch(_){}
      if(stream)stream.getTracks().forEach(function(t){try{t.stop();}catch(_){}});
      if(rawStream && rawStream !== stream)rawStream.getTracks().forEach(function(t){try{t.stop();}catch(_){}});
      if(music){try{music.pause();music.removeAttribute('src');music.load();}catch(_){}}
      if(audioCtx)try{await audioCtx.close();}catch(_){} if(musicUrl)URL.revokeObjectURL(musicUrl);
      v.removeAttribute('src');v.load();v.remove();URL.revokeObjectURL(url);
    }
  }

  /* Creator Studio: public content management, including experimental local trimming. */
  Feed.prototype.openCreator = function () {
    var self = this;
    if (!token() || !myId()) { alert('Zaloguj się, aby otworzyć Creator Studio.'); return; }
    var previous = self.root.querySelector('.rs-creator');
    if (previous && previous.__rsClose) previous.__rsClose();
    self.pauseForOverlay();
    var root = el('section', 'rs-creator');
    root.setAttribute('aria-label', 'Creator Studio');
    root.innerHTML = '<div class="cs-head"><button class="cs-back" type="button" aria-label="Zamknij Creator Studio">←</button><div><small>RT</small><h2>Creator Studio</h2></div><button class="cs-new" type="button">＋ Dodaj</button></div>' +
      '<div class="cs-body"><div class="cs-intro"><span>TWOJE MIEJSCE</span><h3>Twoje publikacje</h3><p>Zarządzaj opisami i filmami, które już opublikowano.</p></div>' +
      '<div class="cs-metrics"><div><b data-metric="count">—</b><small>publikacje*</small></div><div><b data-metric="views">—</b><small>wyświetlenia*</small></div><div><b data-metric="likes">—</b><small>polubienia*</small></div></div>' +
      '<p class="cs-note">* Suma wczytanych publikacji. Wbudowane filmy aplikacji nie są tu edytowalne.</p>' +
      '<div class="cs-status" role="status">Ładowanie…</div><div class="cs-list"></div><button class="cs-more" type="button" hidden>Wczytaj kolejne</button></div>';
    if (!document.getElementById('rises-creator-css')) {
      var style = document.createElement('style'); style.id = 'rises-creator-css';
      style.textContent = '.rise-social-root .rs-creator{position:absolute!important;inset:0!important;z-index:360!important;background:#f5f6f9!important;color:#1d2330!important;display:flex!important;flex-direction:column!important;overflow:hidden!important;font-family:system-ui,sans-serif!important;touch-action:pan-y!important}.rs-creator *{box-sizing:border-box}.rs-creator .cs-head{display:flex;align-items:center;gap:10px;padding:max(14px,env(safe-area-inset-top)) 14px 12px;background:#fff;border-bottom:1px solid #e5e8ef;flex:none}.rs-creator .cs-head div{flex:1;min-width:0}.rs-creator .cs-head small{color:#8b6b25;font-weight:800;letter-spacing:.12em;font-size:9px}.rs-creator h2{font-size:18px;line-height:1.2;margin:2px 0}.rs-creator button{font:inherit;cursor:pointer}.rs-creator .cs-back{border:0;background:#f1f3f7;color:#202532;border-radius:12px;width:40px;height:40px;font-size:23px;flex:none}.rs-creator .cs-new,.rs-creator .cs-save{border:0;background:#1e2838;color:white;padding:10px 13px;border-radius:12px;font-weight:700}.rs-creator .cs-body{padding:18px 14px 110px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y}.rs-creator .cs-intro{background:linear-gradient(135deg,#202d40,#42536a);border-radius:18px;padding:18px;color:white}.rs-creator .cs-intro span{font-size:10px;letter-spacing:.13em;color:#f6d584;font-weight:800}.rs-creator .cs-intro h3{font-size:21px;margin:7px 0}.rs-creator .cs-intro p{color:#dfe7f4;font-size:13px;line-height:1.4;margin:0}.rs-creator .cs-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:12px}.rs-creator .cs-metrics div{background:#fff;border:1px solid #e6e9ef;border-radius:14px;padding:12px 8px;min-width:0}.rs-creator .cs-metrics b{display:block;font-size:18px;overflow-wrap:anywhere}.rs-creator .cs-metrics small{display:block;color:#697486;font-size:10px;margin-top:3px;overflow-wrap:anywhere}.rs-creator .cs-note,.rs-creator .cs-status{font-size:12px;line-height:1.45;color:#697486;margin:10px 2px}.rs-creator .cs-item{background:white;border:1px solid #e4e7ee;border-radius:16px;padding:14px;margin:10px 0;min-width:0}.rs-creator .cs-item h4{margin:0 0 5px;font-size:15px;overflow-wrap:anywhere}.rs-creator .cs-item p{font-size:13px;color:#606b7a;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0 9px}.rs-creator .cs-item small{color:#6e7784;font-size:11px}.rs-creator .cs-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:11px}.rs-creator .cs-edit,.rs-creator .cs-delete,.rs-creator .cs-more,.rs-creator .cs-cancel{border:1px solid #dce1e9;border-radius:10px;background:#f8f9fb;color:#263342;font-size:12px;font-weight:700;padding:9px 12px}.rs-creator .cs-delete{color:#a63535}.rs-creator textarea{display:block;width:100%;min-height:100px;resize:vertical;border:1px solid #cfd7e4;border-radius:10px;padding:10px;margin:8px 0;font:inherit;font-size:14px;color:#202838;background:white}.rs-creator .cs-file{display:block;font-size:12px;line-height:1.4;color:#536074;overflow-wrap:anywhere;margin:9px 0}.rs-creator input[type=file]{display:block;width:100%;margin-top:6px;font-size:12px}.rs-creator .cs-error{color:#ac3030!important}.rs-creator .cs-more{width:100%;margin-top:8px}.rs-creator button:disabled{opacity:.5;cursor:wait}';
      style.textContent += '.rs-creator .cs-trim{margin:12px 0;padding:12px;border:1px solid #e1e6ee;border-radius:12px;background:#f7f9fc;font-size:12px}.rs-creator .cs-time{display:flex;gap:10px;flex-wrap:wrap}.rs-creator .cs-time label{flex:1;min-width:70px}.rs-creator .cs-time input{width:100%;padding:8px;border:1px solid #ccd5e0;border-radius:8px;margin:5px 0}.rs-creator .cs-trim button{border:1px solid #cfd8e3;border-radius:9px;padding:9px;margin:5px 5px 5px 0;background:white}.rs-creator .cs-trim-msg{line-height:1.4;margin:5px 0;color:#596575}.rs-creator .cs-trim-preview{width:100%;max-height:260px;background:#101720;border-radius:10px}';
      document.head.appendChild(style);
    }
    self.root.appendChild(root);
    var closed = false, dirty = false, items = [], offset = 0, more = false, loading = false, activeTrim = null;
    // App shell disables native touch scrolling; scroll this panel explicitly.
    var bodyScroll = root.querySelector('.cs-body'), touchStartY = 0, touchStartScroll = 0, touching = false;
    function touchStart(e) {
      if (e.touches.length !== 1 || !bodyScroll.contains(e.target) || (e.target.closest && e.target.closest('textarea,input,select'))) return;
      touching = true; touchStartY = e.touches[0].clientY; touchStartScroll = bodyScroll.scrollTop;
    }
    function touchMove(e) {
      if (!touching || e.touches.length !== 1) return;
      var dy = touchStartY - e.touches[0].clientY;
      if (Math.abs(dy) < 5) return;
      bodyScroll.scrollTop = touchStartScroll + dy;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
    }
    function touchEnd() { touching = false; }
    window.addEventListener('touchstart', touchStart, {passive:true, capture:true});
    window.addEventListener('touchmove', touchMove, {passive:false, capture:true});
    window.addEventListener('touchend', touchEnd, {passive:true, capture:true});
    window.addEventListener('touchcancel', touchEnd, {passive:true, capture:true});
    function close() { if (closed) return; closed = true; if(activeTrim)activeTrim.abort(); root.querySelectorAll('.cs-editor').forEach(function(x){if(x.__dispose)x.__dispose();}); window.removeEventListener('touchstart',touchStart,true); window.removeEventListener('touchmove',touchMove,true); window.removeEventListener('touchend',touchEnd,true); window.removeEventListener('touchcancel',touchEnd,true); root.remove(); unbindLayer(close); if (dirty) self.load(true).then(function(){ var card=self.wrap.querySelector('.rs-card'); if(card){card.setAttribute('data-userpaused','1');var v=card.querySelector('video');if(v)v.pause();} }); }
    root.__rsClose = close;
    pushLayer(close);
    root.querySelector('.cs-back').addEventListener('click', close);
    root.querySelector('.cs-new').addEventListener('click', function () { close(); self.openPostSheet(); });
    var list = root.querySelector('.cs-list'), msg = root.querySelector('.cs-status'), moreBtn = root.querySelector('.cs-more');
    function say(text, bad) { if (closed) return; msg.textContent = text; msg.classList.toggle('cs-error', !!bad); }
    function paint() {
      if (closed) return;
      root.querySelector('[data-metric="count"]').textContent = nfmt(items.length);
      root.querySelector('[data-metric="views"]').textContent = nfmt(items.reduce(function(n,p){return n+(Number(p.views)||0);},0));
      root.querySelector('[data-metric="likes"]').textContent = nfmt(items.reduce(function(n,p){return n+(Number(p.likes)||0);},0));
      list.innerHTML = '';
      items.forEach(function (p) {
        var item = el('article', 'cs-item');
        var kind = p.kind === 'video' ? 'Film' : p.kind === 'photo' ? 'Zdjęcie' : 'Wpis';
        item.innerHTML = '<h4>' + esc(kind) + ' · ' + esc(timeAgo(p.created_at)) + '</h4><p>' + esc(p.body || 'Bez opisu') + '</p>' +
          '<small>▶ ' + nfmt(p.views) + ' · ♥ ' + nfmt(p.likes) + ' · 💬 ' + nfmt(p.comments) + '</small>' +
          '<div class="cs-actions"><button type="button" class="cs-edit">Edytuj</button><button type="button" class="cs-delete">Usuń</button></div><div class="cs-editor"></div>';
        var editor = item.querySelector('.cs-editor');
        item.querySelector('.cs-edit').addEventListener('click', function () {
          if (editor.childNodes.length) { if(editor.__dispose)editor.__dispose(); editor.innerHTML = ''; return; }
          editor.innerHTML = '<label>Opis<textarea maxlength="500" aria-label="Opis publikacji"></textarea></label>' +
            (p.kind === 'video' || p.kind === 'photo' ? '<label class="cs-file">Opcjonalnie zastąp plik własnym gotowym ' + (p.kind === 'video' ? 'filmem' : 'zdjęciem') + ' (do 50 MB).<input type="file" accept="' + (p.kind === 'video' ? 'video/*' : 'image/*') + '"></label>' : '') +
            (p.kind === 'video' ? '<div class="cs-trim"><b>Przytnij film · eksperymentalne</b><p>Podaj czas w sekundach. Maksymalnie 60 s. Eksport trwa tyle co fragment i może odtwarzać dźwięk; nie zamykaj aplikacji. Plik WebM zostanie wysłany dopiero po zapisaniu.</p><label class="cs-music">Opcjonalnie dodaj własną muzykę (plik audio do 20 MB). Potwierdzasz, że masz prawo jej użyć.<input class="cs-music-file" type="file" accept="audio/*"></label><div class="cs-time"><label>Od <input type="number" class="cs-start" min="0" step="0.1" value="0"></label><label>Do <input type="number" class="cs-end" min="1" step="0.1" value="10"></label></div><button type="button" class="cs-trim-run">Przygotuj fragment</button><button type="button" class="cs-trim-stop" hidden>Anuluj eksport</button><div class="cs-trim-msg" role="status"></div><video class="cs-trim-preview" controls playsinline hidden></video></div>' : '') +
            (p.kind === 'video' ? '<div class="cs-subtitles"><b>Napisy w Rises</b><p>Wpisz napisy z czasem w formacie SRT. Wyświetlą się w Rises, ale nie będą wgrane w pobrany film. Po zastąpieniu filmu dotychczasowe napisy zostaną usunięte.</p><textarea class="cs-srt" aria-label="Napisy SRT" maxlength="12000" disabled placeholder="1&#10;00:00:00,000 --&gt; 00:00:03,000&#10;Tekst napisu"></textarea><button type="button" class="cs-srt-save" disabled>Zapisz napisy</button><div class="cs-srt-status" role="status">Ładowanie napisów…</div></div>' : '') +
            '<div class="cs-actions"><button type="button" class="cs-save">Zapisz zmiany</button><button type="button" class="cs-cancel">Anuluj</button></div><div class="cs-edit-status" role="status"></div>';
          var trimmedFile = null, previewUrl = null, ownTrim = null, trimRequested = false;
          function disposeEditor() { if(ownTrim)ownTrim.abort(); if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;} }
          editor.__dispose = disposeEditor;
          editor.querySelector('textarea').value = p.body || '';
          var srtInput=editor.querySelector('.cs-srt'), srtSave=editor.querySelector('.cs-srt-save'), srtStatus=editor.querySelector('.cs-srt-status');
          if(srtInput){
            readCreatorCaptions(p.id).then(function(s){if(!editor.isConnected)return;srtInput.value=s;srtInput.disabled=false;srtSave.disabled=false;srtStatus.textContent='';})
              .catch(function(){if(editor.isConnected)srtStatus.textContent='Nie udało się wczytać napisów. Zamknij edycję i spróbuj ponownie.';});
            srtSave.addEventListener('click',async function(){
              var val=srtInput.value.replace(/\r\n?/g,'\n').trim();
              try{parseCreatorSrt(val);}catch(e){srtStatus.textContent=e.message;return;}
              if(!token()||!myId()){srtStatus.textContent='Sesja wygasła. Zaloguj się ponownie.';return;}
              srtSave.disabled=true;srtStatus.textContent='Zapisywanie…';
              try{
                var r=await fetch(SB+'/rest/v1/posts?id=eq.'+encodeURIComponent(p.id)+'&author_id=eq.'+encodeURIComponent(myId())+'&select=id',{method:'PATCH',headers:{apikey:KEY,Authorization:'Bearer '+token(),'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({captions_srt:val||null})});
                var rows=r.ok?await r.json():[];if(!Array.isArray(rows)||!rows.length)throw new Error('Nie udało się zapisać napisów.');
                dirty=true;srtStatus.textContent=val?'Zapisano napisy widoczne w Rises.':'Usunięto napisy.';
              }catch(e){srtStatus.textContent=e.message||'Nie udało się zapisać napisów.';}finally{if(editor.isConnected)srtSave.disabled=false;}
            });
          }
          var fileInput = editor.querySelector('.cs-file input[type=file]');
          if (fileInput) fileInput.addEventListener('change', function(){trimmedFile=null;var m=editor.querySelector('.cs-music-file');trimRequested=!!(m && m.files && m.files.length);if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}var preview=editor.querySelector('.cs-trim-preview');if(preview){preview.removeAttribute('src');preview.hidden=true;}});
          editor.querySelector('.cs-cancel').addEventListener('click', function () { disposeEditor(); editor.innerHTML = ''; });
          var trimBtn = editor.querySelector('.cs-trim-run');
          if(trimBtn) {
            var trimMsg=editor.querySelector('.cs-trim-msg'), stopBtn=editor.querySelector('.cs-trim-stop'), saveBtn=editor.querySelector('.cs-save');
            ['.cs-start','.cs-end'].forEach(function(selector){editor.querySelector(selector).addEventListener('input',function(){
              if(!trimmedFile) return; trimmedFile=null; trimRequested=true;
              if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
              var pv=editor.querySelector('.cs-trim-preview');pv.removeAttribute('src');pv.hidden=true;
              trimMsg.textContent='Czas zmieniono. Przygotuj fragment ponownie przed zapisaniem.';
            });});
            editor.querySelector('.cs-music-file').addEventListener('change',function(){
              trimRequested=true; trimmedFile=null;
              if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
              var pv=editor.querySelector('.cs-trim-preview');pv.removeAttribute('src');pv.hidden=true;
              trimMsg.textContent='Muzykę zmieniono. Przygotuj fragment ponownie przed zapisaniem.';
            });
            stopBtn.addEventListener('click',function(){if(ownTrim)ownTrim.abort();});
            trimBtn.addEventListener('click', async function(){
              if(activeTrim) {trimMsg.textContent='Inny eksport jest już uruchomiony.';return;}
              // A failed new attempt must not silently save the previous export.
              trimRequested=true; trimmedFile=null; if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
              var oldPreview=editor.querySelector('.cs-trim-preview');oldPreview.removeAttribute('src');oldPreview.hidden=true;
              var start=Number(editor.querySelector('.cs-start').value), end=Number(editor.querySelector('.cs-end').value);
              if (!Number.isFinite(start)||!Number.isFinite(end)||start<0||end-start<1||end-start>60) {trimMsg.textContent='Podaj poprawny fragment od 1 do 60 sekund.';return;}
              ownTrim = new AbortController(); activeTrim=ownTrim; var controller=ownTrim;
              trimBtn.disabled=true;saveBtn.disabled=true;fileInput.disabled=true;editor.querySelector('.cs-music-file').disabled=true;editor.querySelector('.cs-start').disabled=true;editor.querySelector('.cs-end').disabled=true;stopBtn.hidden=false;trimMsg.textContent='Przygotowywanie filmu…';
              try {
                var source = fileInput && fileInput.files[0];
                if (!source) {
                  if (!p.media_url || !p.media_url.startsWith(SB + '/storage/v1/object/public/posts-media/')) throw new Error('Nie można pobrać tego pliku do edycji.');
                  var res=await fetch(p.media_url,{signal:controller.signal}); if(!res.ok)throw new Error('Nie udało się pobrać filmu.');
                  var size=Number(res.headers.get('content-length')); if(size>50*1024*1024)throw new Error('Film przekracza limit 50 MB.');
                  var blob=await res.blob(); if(blob.size>50*1024*1024)throw new Error('Film przekracza limit 50 MB.');
                  source = new File([blob], 'film.mp4', {type:blob.type || p.media_type || 'video/mp4'});
                }
                var musicFile=editor.querySelector('.cs-music-file').files[0] || null;
                var result=await creatorTrimFile(source,start,end,function(n){if(editor.isConnected)trimMsg.textContent='Eksport: '+Math.floor(n)+'%';},controller.signal,musicFile);
                if(!editor.isConnected || controller.signal.aborted)return;
                trimmedFile=result;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(result);
                var prev=editor.querySelector('.cs-trim-preview');prev.src=previewUrl;prev.hidden=false;
                trimMsg.textContent='Fragment gotowy. Obejrzyj go i wybierz Zapisz zmiany, aby zastąpić publikację.';
              } catch(e) {if(editor.isConnected)trimMsg.textContent=controller.signal.aborted?'Eksport anulowany.':(e.message || 'Eksport nie powiódł się.');}
              finally {if(activeTrim===controller)activeTrim=null;ownTrim=null;if(editor.isConnected){trimBtn.disabled=false;saveBtn.disabled=false;fileInput.disabled=false;editor.querySelector('.cs-music-file').disabled=false;editor.querySelector('.cs-start').disabled=false;editor.querySelector('.cs-end').disabled=false;stopBtn.hidden=true;}}
            });
          }
          editor.querySelector('.cs-save').addEventListener('click', async function () {
            var btn = this, status = editor.querySelector('.cs-edit-status');
            var caption = editor.querySelector('textarea').value.trim(), input = editor.querySelector('.cs-file input[type=file]'), file = trimmedFile || (input && input.files[0]);
            if (trimRequested && !trimmedFile) { status.textContent = 'Przygotuj fragment ponownie albo wybierz plik ponownie, by zapisać bez przycinania.'; return; }
            if (p.kind === 'text' && !caption) { status.textContent = 'Wpis nie może być pusty.'; return; }
            if (file && (file.size > 50 * 1024 * 1024 || !file.type || !file.type.startsWith(p.kind === 'video' ? 'video/' : 'image/'))) { status.textContent = 'Wybierz właściwy plik do 50 MB.'; return; }
            if (!token() || !myId()) { status.textContent = 'Sesja wygasła. Zaloguj się ponownie.'; return; }
            btn.disabled = true; status.textContent = 'Zapisywanie…';
            var path = null, payload = { body: caption || null };
            try {
              if (file) {
                var ext = (file.name.split('.').pop() || '').replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0,8) || (p.kind === 'video' ? 'mp4' : 'jpg');
                path = myId() + '/edit-' + Date.now() + '-' + Math.random().toString(36).slice(2,10) + '.' + ext;
                var up = await fetch(SB + '/storage/v1/object/posts-media/' + path, {method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token(),'Content-Type':file.type,'x-upsert':'false'},body:file});
                if (!up.ok) { path = null; throw new Error('Nie udało się przesłać pliku.'); }
                payload.media_url = SB + '/storage/v1/object/public/posts-media/' + path; payload.media_type = file.type; payload.thumb_url = null; payload.duration_ms = null; if(p.kind==='video')payload.captions_srt=null;
              }
              var res = await fetch(SB + '/rest/v1/posts?id=eq.' + encodeURIComponent(p.id) + '&author_id=eq.' + encodeURIComponent(myId()) + '&select=id', {method:'PATCH',headers:{apikey:KEY,Authorization:'Bearer '+token(),'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify(payload)});
              var updated = res.ok ? await res.json() : [];
              if (!Array.isArray(updated) || !updated.length) throw new Error('Nie udało się zapisać. Sprawdź uprawnienia i spróbuj ponownie.');
              disposeEditor(); dirty = true; p.body = payload.body; if (path) { p.media_url=payload.media_url; p.media_type=payload.media_type; }
              say('Zapisano zmiany. Poprzedni plik może pozostać dostępny pod starym linkiem.', false); paint();
            } catch(e) {
              // Do not remove uploaded media on an ambiguous network error: the update may have committed.
              status.textContent = e.message || 'Nie udało się zapisać.'; btn.disabled = false;
            }
          });
        });
        item.querySelector('.cs-delete').addEventListener('click', async function () {
          if (!confirm('Usunąć publikację z Rises? Stary bezpośredni link do pliku może nadal działać.')) return;
          var btn=this; btn.disabled=true;
          try { var r=await rpc('post_delete',{p_post:p.id}); if (!r || !r.ok) throw new Error('Nie udało się usunąć publikacji.'); dirty=true; items=items.filter(function(x){return x.id!==p.id;}); say('Usunięto publikację. Jej plik może pozostać dostępny pod starym linkiem.',false); paint(); }
          catch(e) { say(safeMsg(e, 'Nie udało się usunąć publikacji.'),true); btn.disabled=false; }
        });
        list.appendChild(item);
      });
      moreBtn.hidden = !more;
    }
    async function load() {
      if (loading) return; loading = true; moreBtn.disabled = true; say('Ładowanie…', false);
      try {
        var rows = await rpc('posts_feed', {p_limit:30,p_offset:offset,p_scope:'mine'});
        if (!Array.isArray(rows)) throw new Error('Nie udało się wczytać publikacji.');
        offset += rows.length; more = rows.length === 30;
        var ids = {}; items.forEach(function(p){ids[p.id]=true;}); rows.forEach(function(p){if(!ids[p.id]){ids[p.id]=true;items.push(p);}});
        paint(); say(items.length ? '' : 'Nie masz jeszcze publikacji. Dodaj pierwszą przyciskiem u góry.', false);
      } catch(e) { say('Nie udało się wczytać publikacji. Sprawdź połączenie i spróbuj ponownie.',true); more=true; moreBtn.hidden=false; }
      loading=false; moreBtn.disabled=false;
    }
    moreBtn.addEventListener('click', load); load();
  };

  /* Manually enabled fixed away notice; this is not an AI assistant. */
  Feed.prototype.openAway = function () {
    var self=this;if(!token()||!myId()){alert('Zaloguj się, aby ustawić tryb nieobecności.');return;}
    if(document.querySelector('.rise-away'))return;
    self.pauseForOverlay();var root=el('section','rise-away');root.setAttribute('role','dialog');root.setAttribute('aria-label','Tryb nieobecności');
    root.innerHTML='<div class="away-head"><button class="away-close" type="button" aria-label="Zamknij">←</button><h2>Tryb nieobecności</h2></div><div class="away-body"><div class="away-card"><b class="away-state">Sprawdzam…</b><p>Po Twoim włączeniu Rises wyśle stałą odpowiedź na prywatną wiadomość tekstową. To nie jest AI: nie analizuje stylu ani nie korzysta z zewnętrznego modelu.</p><blockquote>Automatyczna odpowiedź: Właściciel konta jest teraz niedostępny i odpowie, gdy będzie mógł.</blockquote><p>Odpowiedź jest oznaczona jako automatyczna. Maksymalnie jedna na osobę co 12 godzin i 20 dziennie (UTC), również po ponownym włączeniu. Nie działa w grupach. Dane ograniczające powtórzenia są okresowo usuwane po upływie limitów. Po wyłączeniu wcześniejsze wiadomości pozostają w rozmowach.</p><label>Na jak długo? <select class="away-duration"><option value="60">1 godzina</option><option value="480">8 godzin</option><option value="1440">24 godziny</option><option value="4320">3 dni</option></select></label><label class="away-consent"><input type="checkbox"> Rozumiem i chcę włączyć tę automatyczną odpowiedź.</label><div class="away-buttons"><button class="away-on" type="button" disabled>Włącz</button><button class="away-off" type="button" disabled>Wyłącz</button></div><p class="away-status" role="status">Ładowanie…</p></div></div>';
    if(!document.getElementById('rise-away-css')){var css=document.createElement('style');css.id='rise-away-css';css.textContent='.rise-away{position:fixed!important;inset:0!important;z-index:600!important;background:#f4f6fa!important;color:#202b3a!important;display:flex;flex-direction:column;font:14px/1.45 system-ui,sans-serif;touch-action:pan-y}.rise-away *{box-sizing:border-box}.rise-away .away-head{flex:none;display:flex;align-items:center;gap:12px;background:#fff;border-bottom:1px solid #e2e7ee;padding:max(14px,env(safe-area-inset-top)) 14px 12px}.rise-away h2{font-size:18px;line-height:1.2;margin:0}.rise-away button{font:inherit;cursor:pointer}.rise-away .away-close{border:0;background:#eef1f6;border-radius:12px;width:40px;height:40px;font-size:23px;flex:none}.rise-away .away-body{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:16px 14px 120px}.rise-away .away-card{background:white;border:1px solid #e2e8f0;border-radius:16px;padding:16px;overflow-wrap:anywhere}.rise-away .away-state{display:block;font-size:17px}.rise-away p{color:#536174}.rise-away blockquote{margin:12px 0;background:#edf4fb;border-left:3px solid #5780ac;border-radius:8px;padding:12px}.rise-away label{display:block;margin:16px 0;font-weight:600}.rise-away select{display:block;width:100%;padding:10px;border-radius:9px;border:1px solid #cad5e2;background:white;color:#253248;font:inherit}.rise-away .away-consent{display:flex;align-items:flex-start;gap:9px;font-weight:500}.rise-away input{margin-top:4px}.rise-away .away-buttons{display:flex;gap:8px;flex-wrap:wrap}.rise-away .away-buttons button{padding:10px 16px;border-radius:10px;border:1px solid #cbd5e1;background:#f8fafc;color:#1e293b;font-weight:700}.rise-away .away-buttons .away-on{background:#263b55;color:#fff}.rise-away button:disabled{opacity:.5}.rise-away .away-status{font-size:12px;line-height:1.4}';document.head.appendChild(css);}
    document.body.appendChild(root);var body=root.querySelector('.away-body'),closed=false, busy=false, started=false, sy=0,ss=0;
    function start(e){if(e.touches.length!==1||!body.contains(e.target)||(e.target.closest&&e.target.closest('input,select,textarea')))return;started=true;sy=e.touches[0].clientY;ss=body.scrollTop;}
    function move(e){if(!started||e.touches.length!==1)return;var dy=sy-e.touches[0].clientY;if(Math.abs(dy)<5)return;body.scrollTop=ss+dy;if(e.cancelable)e.preventDefault();e.stopPropagation();}
    function end(){started=false;}
    window.addEventListener('touchstart',start,{passive:true,capture:true});window.addEventListener('touchmove',move,{passive:false,capture:true});window.addEventListener('touchend',end,{passive:true,capture:true});window.addEventListener('touchcancel',end,{passive:true,capture:true});
    function close(){if(closed)return;closed=true;window.removeEventListener('touchstart',start,true);window.removeEventListener('touchmove',move,true);window.removeEventListener('touchend',end,true);window.removeEventListener('touchcancel',end,true);root.remove();unbindLayer(close);}
    pushLayer(close);root.querySelector('.away-close').addEventListener('click',close);
    var state=root.querySelector('.away-state'),status=root.querySelector('.away-status'),on=root.querySelector('.away-on'),off=root.querySelector('.away-off');
    function show(a){if(closed)return;if(!a || typeof a.enabled!=='boolean' || (a.enabled && (!a.expires_at || !Number.isFinite(new Date(a.expires_at).getTime()))))throw new Error('invalid_status');var active=a.enabled;state.textContent=active?'Włączony do '+new Date(a.expires_at).toLocaleString('pl-PL'):'Wyłączony';status.textContent=active?'Automatyczna odpowiedź jest aktywna.':'Nie wysyłamy automatycznych odpowiedzi.';on.disabled=false;off.disabled=!active;}
    function refresh(){on.disabled=true;off.disabled=true;status.textContent='Sprawdzam ustawienia…';return rpc('rise_away_get',{}).then(show).catch(function(){if(!closed){state.textContent='Stan nieznany';status.textContent='Nie udało się sprawdzić stanu. Możesz spróbować wyłączyć tryb lub wrócić później.';off.disabled=false;}});}
    on.addEventListener('click',async function(){if(busy)return;if(!root.querySelector('.away-consent input').checked){status.textContent='Zaznacz zgodę, aby włączyć tryb.';return;}busy=true;on.disabled=true;off.disabled=true;status.textContent='Włączanie…';try{var r=await rpc('rise_away_set',{p_minutes:Number(root.querySelector('.away-duration').value),p_confirm:true});root.querySelector('.away-consent input').checked=false;show(r);}catch(_){if(!closed){state.textContent='Stan nieznany';status.textContent='Nie udało się potwierdzić zmiany. Sprawdzam…';await refresh();}}finally{busy=false;}});
    off.addEventListener('click',async function(){if(busy)return;busy=true;on.disabled=true;off.disabled=true;status.textContent='Wyłączanie…';try{var r=await rpc('rise_away_off',{});show(r);}catch(_){if(!closed){state.textContent='Stan nieznany';status.textContent='Nie udało się potwierdzić zmiany. Sprawdzam…';await refresh();}}finally{busy=false;}});
    refresh();
  };

  function enablePlusSheetTouch(sh) {
    var box=sh.querySelector('.rs-sheet-box'), active=false, y=0, top=0;
    sh.classList.add('rs-plus-scroll');
    if(!document.getElementById('rise-plus-scroll-css')){var st=document.createElement('style');st.id='rise-plus-scroll-css';st.textContent='.rs-plus-scroll .rs-sheet-box > *{flex-shrink:0}';document.head.appendChild(st);}
    function cleanup(){window.removeEventListener('touchstart',start,true);window.removeEventListener('touchmove',move,true);window.removeEventListener('touchend',end,true);window.removeEventListener('touchcancel',end,true);}
    function start(e){if(!sh.isConnected){cleanup();return;}if(e.touches.length!==1||!box.contains(e.target))return;active=true;y=e.touches[0].clientY;top=box.scrollTop;}
    function move(e){if(!active||e.touches.length!==1)return;var dy=y-e.touches[0].clientY;if(Math.abs(dy)<5)return;box.scrollTop=top+dy;if(e.cancelable)e.preventDefault();e.stopPropagation();}
    function end(){active=false;}
    window.addEventListener('touchstart',start,{passive:true,capture:true});window.addEventListener('touchmove',move,{passive:false,capture:true});window.addEventListener('touchend',end,{passive:true,capture:true});window.addEventListener('touchcancel',end,{passive:true,capture:true});
    return cleanup;
  }

  Feed.prototype.openComposer = function () {
    var self = this;
    if (this.sheet) return;
    var sh = el('div', 'rs-sheet');
    sh.innerHTML =
      '<div class="rs-sheet-box">' +
        '<div class="rs-sheet-head"><b>Co publikujesz?</b><button class="rs-x" data-a="close">✕</button></div>' +
        '<div class="rs-plus-menu">' +
          '<button class="rs-plus-opt" data-new="post"><span>🎬</span><b>Film, zdjęcie lub wpis</b><small>Dodaj do zakładki Wideo</small></button>' +
          '<button class="rs-plus-opt" data-new="ideas"><span>✨</span><b>Pomysłownik AI</b><small>Trzy pomysły na publikację</small></button>' +
          '<button class="rs-plus-opt" data-new="orbpro"><span>🧠</span><b>Mey Pro za Orbs</b><small>Pojedyncze pytanie do modelu Pro</small></button>' +
          '<button class="rs-plus-opt" data-new="away"><span>🌙</span><b>Tryb nieobecności</b><small>Stała odpowiedź w prywatnych wiadomościach</small></button>' +
          '<button class="rs-plus-opt live" data-new="live"><span>🔴</span><b>Rozpocznij LIVE</b><small>Transmisja na żywo z czatem</small></button>' +
          '<button class="rs-plus-opt me" data-new="profile"><span>👤</span><b>Mój profil</b><small>Twoje filmy, obserwujący, reklamy</small></button>' +
          '<button class="rs-plus-opt" data-new="creator"><span>🎞️</span><b>Creator Studio</b><small>Zarządzaj swoimi publikacjami</small></button>' +
        '</div>' +
      '</div>';
    this.root.appendChild(sh);
    this.sheet = sh;
    var detachPlus=enablePlusSheetTouch(sh);
    var shOuter = function () { detachPlus();if (sh.parentNode) sh.remove(); self.sheet = null; };
    sh.querySelector('[data-a="close"]').addEventListener('click', shOuter);
    Array.prototype.forEach.call(sh.querySelectorAll('[data-new]'), function (b) {
      b.addEventListener('click', function () {
        var kind = b.getAttribute('data-new');
        shOuter();
        if (kind === 'ideas') openIdeasAI();
        else if (kind === 'orbpro') openOrbPro();
        else if (kind === 'live') self.openLive();
        else if (kind === 'profile') self.openProfile(myId());
        else if (kind === 'creator') self.openCreator();
        else if (kind === 'away') self.openAway();
        else self.openPostSheet();
      });
    });
    return;
  };

  Feed.prototype.openPostSheet = function () {
    var self = this;
    if (this.sheet) return;
    var sh = el('div', 'rs-sheet');sh.classList.add('rs-creator-composer');
    sh.innerHTML =
      '<div class="rs-sheet-box">' +
        '<div class="rs-sheet-head"><b>Nowy post</b><button class="rs-x" data-a="close">✕</button></div>' +
        '<div class="rs-tabs">' +
          '<button class="on" data-t="video">🎬 Film</button>' +
          '<button data-t="photo">📷 Zdjęcie</button>' +
          '<button data-t="text">✍️ Tekst</button>' +
        '</div>' +
        '<label class="rs-pick"><input type="file" accept="video/*" hidden>' +
          '<span class="rs-pick-txt">Dotknij, aby wybrać film z galerii</span></label>' +
        '<div class="rs-preview"></div>' +
        '<textarea class="rs-caption-in" rows="3" maxlength="500" placeholder="Opis (opcjonalnie)"></textarea>' +
        '<details class="rs-agent"><summary>✨ Creator Agent · propozycja tytułu i opisu</summary><p>Tekst i zdjęcie trafią do dostawcy wybranego w API AI · RT ID, a bez konfiguracji do dotychczasowego dostawcy OpenRouter/NVIDIA. Mogą obowiązywać opłaty i zasady tego dostawcy. Nie przesyłaj danych osób bez ich zgody. Analiza filmów pozostaje niedostępna.</p><label><input type="checkbox" class="rs-agent-consent"> Zgadzam się na przesłanie do wybranego dostawcy API. Potwierdzam prawa do materiału.</label><div><button type="button" class="rs-agent-run">Przygotuj propozycję</button> <button type="button" class="rs-agent-stop" hidden>Anuluj</button></div><div class="rs-agent-status" role="status"></div><div class="rs-agent-result" hidden><label>Tytuł<input class="rs-agent-title" maxlength="80"></label><label>Opis<textarea class="rs-agent-description" maxlength="350"></textarea></label><button type="button" class="rs-agent-apply">Użyj w opisie publikacji</button><p>Tytuł i opis zostaną połączone w opisie. Publikujesz dopiero przyciskiem Opublikuj.</p></div></details>' +
        '<button class="rs-publish">Opublikuj</button>' +
        '<div class="rs-progress"><i></i></div>' +
        '<div class="rs-sheet-msg"></div>' +
      '</div>';
    this.root.appendChild(sh);
    this.sheet = sh;
    // The app shell disables native touch panning: let this long composer scroll.
    var composerBox=sh.querySelector('.rs-sheet-box'), startY=0, startScroll=0, composerTouch=false;
    function composerGestureDetach(){window.removeEventListener('touchstart',composerStart,true);window.removeEventListener('touchmove',composerMove,true);window.removeEventListener('touchend',composerEnd,true);window.removeEventListener('touchcancel',composerEnd,true);}
    function composerStart(e){if(!sh.isConnected){composerGestureDetach();return;}if(e.touches.length!==1||!composerBox.contains(e.target)||(e.target.closest&&e.target.closest('textarea,input,select')))return;composerTouch=true;startY=e.touches[0].clientY;startScroll=composerBox.scrollTop;}
    function composerMove(e){if(!composerTouch||e.touches.length!==1)return;var dy=startY-e.touches[0].clientY;if(Math.abs(dy)<5)return;composerBox.scrollTop=startScroll+dy;if(e.cancelable)e.preventDefault();e.stopPropagation();}
    function composerEnd(){composerTouch=false;}
    window.addEventListener('touchstart',composerStart,{passive:true,capture:true});window.addEventListener('touchmove',composerMove,{passive:false,capture:true});window.addEventListener('touchend',composerEnd,{passive:true,capture:true});window.addEventListener('touchcancel',composerEnd,{passive:true,capture:true});

    var kind = 'video';
    var file = null;
    var tabs = sh.querySelectorAll('.rs-tabs button');
    var input = sh.querySelector('.rs-pick input');
    var pickTxt = sh.querySelector('.rs-pick-txt');
    var pick = sh.querySelector('.rs-pick');
    var preview = sh.querySelector('.rs-preview');
    var pub = sh.querySelector('.rs-publish');
    var msg = sh.querySelector('.rs-sheet-msg');
    var bar = sh.querySelector('.rs-progress i');
    var agentAbort=null, agentResult=sh.querySelector('.rs-agent-result'), agentStatus=sh.querySelector('.rs-agent-status');
    var agentStyle=document.getElementById('rises-creator-agent-css');
    if(!agentStyle){agentStyle=document.createElement('style');agentStyle.id='rises-creator-agent-css';agentStyle.textContent='.rs-creator-composer .rs-sheet-box > *{flex-shrink:0}.rs-creator-composer .rs-caption-in{min-height:78px!important}.rs-sheet .rs-agent{border:1px solid #d9e0ea;background:#f8fafc;color:#253143;border-radius:12px;margin:10px 0;padding:11px;font-size:12px;line-height:1.45;overflow-wrap:anywhere}.rs-sheet .rs-agent summary{font-weight:700;cursor:pointer}.rs-sheet .rs-agent p{font-size:12px;margin:8px 0}.rs-sheet .rs-agent label{display:block;margin:8px 0}.rs-sheet .rs-agent input:not([type=checkbox]),.rs-sheet .rs-agent textarea{display:block;box-sizing:border-box;width:100%;border:1px solid #cfd8e4;border-radius:8px;padding:8px;color:#1d283a;background:#fff}.rs-sheet .rs-agent button{font:inherit;border:1px solid #cfd8e4;background:#fff;color:#1d283a;padding:8px;border-radius:8px;margin:5px 0}.rs-sheet .rs-agent-status{color:#5a6470;margin:5px 0}';document.head.appendChild(agentStyle);}
    function cancelAgent(){if(agentAbort)agentAbort.abort();}
    function clearAgent(){cancelAgent();agentResult.hidden=true;agentStatus.textContent='';}
    function dataUrl(f,signal){return new Promise(function(resolve,reject){var rd=new FileReader();function stop(){try{rd.abort();}catch(_){}reject(new Error('Anulowano.'));}if(signal.aborted)return stop();signal.addEventListener('abort',stop,{once:true});rd.onload=function(){signal.removeEventListener('abort',stop);resolve(rd.result);};rd.onerror=function(){signal.removeEventListener('abort',stop);reject(new Error('Nie udało się odczytać pliku.'));};rd.readAsDataURL(f);});}
    function checkVideo(f,signal){return new Promise(function(resolve,reject){var v=document.createElement('video'),u=URL.createObjectURL(f),timer=setTimeout(function(){finish(new Error('Nie udało się odczytać długości filmu.'));},12000);function finish(e){clearTimeout(timer);signal.removeEventListener('abort',stop);v.removeAttribute('src');v.load();URL.revokeObjectURL(u);e?reject(e):resolve();}function stop(){finish(new Error('Anulowano.'));}v.onloadedmetadata=function(){finish(!Number.isFinite(v.duration)||v.duration>60?new Error('Do analizy AI wybierz film do 60 sekund.'):null);};v.onerror=function(){finish(new Error('Nie udało się odczytać filmu.'));};signal.addEventListener('abort',stop,{once:true});if(signal.aborted)return stop();v.src=u;});}
    sh.querySelector('.rs-agent-stop').addEventListener('click',cancelAgent);
    sh.querySelector('.rs-agent-run').addEventListener('click',async function(){
      if(agentAbort)return;
      if(!sh.querySelector('.rs-agent-consent').checked){agentStatus.textContent='Najpierw wyraź zgodę na przesłanie materiału.';return;}
      var source=file, prompt=sh.querySelector('.rs-caption-in').value.trim();
      if(!source&&!prompt){agentStatus.textContent='Wybierz materiał lub wpisz tekst.';return;}
      if(source && source.type.startsWith('video/')){agentStatus.textContent='Analiza filmów jest obecnie niedostępna. Możesz wpisać tekst w zakładce Tekst.';return;}
      if(source && source.size>2.7*1024*1024){agentStatus.textContent='Do analizy AI plik może mieć maksymalnie 2,7 MB. Nadal możesz opublikować większy plik bez analizy.';return;}
      if(source && !/^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm))$/.test(source.type)){agentStatus.textContent='Analiza obsługuje JPG, PNG, WebP, GIF, MP4 i WebM.';return;}
      if(!token()){agentStatus.textContent='Sesja wygasła. Zaloguj się ponownie.';return;}
      sh.querySelector('.rs-agent-consent').checked=false;
      var ctl=new AbortController();agentAbort=ctl;var run=this,stop=sh.querySelector('.rs-agent-stop');run.disabled=true;stop.hidden=false;agentResult.hidden=true;agentStatus.textContent='Analizuję materiał…';
      try{
        if(source && source.type.startsWith('video/'))await checkVideo(source,ctl.signal);
        var payload={text:prompt,consent:true,consent_provider:'openrouter-nvidia-v2'};if(source)payload.media=await dataUrl(source,ctl.signal);
        var r=await fetch(SB+'/functions/v1/creator-suggest',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token(),'Content-Type':'application/json'},body:JSON.stringify(payload),signal:ctl.signal});
        if(!r.ok){var detail={};try{detail=await r.json();}catch(_){}if(detail.error==='video_temporarily_unavailable')throw new Error('Analiza filmów jest obecnie niedostępna.');if(detail.error==='provider_consent_required')throw new Error('Zaktualizuj aplikację i wyraź zgodę na aktualnego dostawcę.');if(detail.provider_status===402||detail.provider_status===429)throw new Error('Darmowy model jest chwilowo niedostępny lub wyczerpano limit. Spróbuj później.');if(r.status===429)throw new Error('Limit analizy wyczerpany lub usługa niedostępna. Spróbuj później.');if(r.status===401)throw new Error('Sesja wygasła. Zaloguj się ponownie.');throw new Error('Analiza niedostępna. Sprawdź połączenie lub spróbuj później.');}
        var data=await r.json();if(ctl.signal.aborted||!sh.isConnected)return;
        if(typeof data.title!=='string'||typeof data.description!=='string')throw new Error('Nie udało się odczytać propozycji.');
        sh.querySelector('.rs-agent-title').value=data.title.slice(0,80);sh.querySelector('.rs-agent-description').value=data.description.slice(0,350);agentResult.hidden=false;agentStatus.textContent='Propozycja gotowa — sprawdź fakty i edytuj przed użyciem.';
      }catch(e){if(sh.isConnected)agentStatus.textContent=ctl.signal.aborted?'Anulowano.':(e.message||'Analiza się nie powiodła.');}
      finally{if(agentAbort===ctl)agentAbort=null;if(sh.isConnected){run.disabled=false;stop.hidden=true;}}
    });
    sh.querySelector('.rs-agent-apply').addEventListener('click',function(){
      var title=sh.querySelector('.rs-agent-title').value.trim(), desc=sh.querySelector('.rs-agent-description').value.trim();
      sh.querySelector('.rs-caption-in').value=[title,desc].filter(Boolean).join('\n\n').slice(0,500);agentStatus.textContent='Dodano do opisu. Sprawdź wszystko przed publikacją.';
    });

    function setKind(k) {
      clearAgent();kind = k;
      tabs.forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-t') === k); });
      pick.style.display = k === 'text' ? 'none' : 'flex';
      input.accept = k === 'video' ? 'video/*' : 'image/*';
      pickTxt.textContent = k === 'video'
        ? 'Dotknij, aby wybrać film z galerii'
        : 'Dotknij, aby wybrać zdjęcie';
      file = null;
      preview.innerHTML = '';
      msg.textContent = '';
    }
    tabs.forEach(function (t) {
      t.addEventListener('click', function () { setKind(t.getAttribute('data-t')); });
    });
    sh.querySelector('[data-a="close"]').addEventListener('click', function () {
      cancelAgent();composerGestureDetach();sh.remove(); self.sheet = null;
    });
    input.addEventListener('change', function () {
      clearAgent();file = input.files && input.files[0];
      preview.innerHTML = '';
      msg.textContent = '';
      if (!file) return;
      if (file.size > 50 * 1024 * 1024) {
        msg.textContent = 'Plik jest za duży (limit 50 MB).';
        file = null; return;
      }
      var url = URL.createObjectURL(file);
      if (kind === 'video') {
        var v = document.createElement('video');
        v.src = url; v.controls = true; v.playsInline = true; v.muted = true;
        preview.appendChild(v);
      } else {
        var im = document.createElement('img');
        im.src = url; preview.appendChild(im);
      }
      pickTxt.textContent = file.name + ' · ' + (file.size / 1048576).toFixed(1) + ' MB';
    });

    sh.querySelector('.rs-caption-in').addEventListener('input',function(){clearAgent();});
    pub.addEventListener('click', function () {
      cancelAgent();
      var caption = sh.querySelector('.rs-caption-in').value.trim();
      if (kind !== 'text' && !file) { msg.textContent = 'Najpierw wybierz plik.'; return; }
      if (kind === 'text' && !caption) { msg.textContent = 'Napisz coś.'; return; }
      if (!token()) { msg.textContent = 'Sesja wygasła — zaloguj się ponownie.'; return; }

      pub.disabled = true;
      msg.textContent = 'Wysyłam…';
      var ext = (file && file.name && file.name.split('.').pop()) || (kind === 'video' ? 'mp4' : 'jpg');
      var path = myId() + '/' + Date.now() + '.' + ext.replace(/[^a-z0-9]/gi, '').toLowerCase();

      var upload = file ? fetch(SB + '/storage/v1/object/posts-media/' + path, {
        method: 'POST',
        headers: {
          apikey: KEY,
          Authorization: 'Bearer ' + token(),
          'Content-Type': file.type || 'application/octet-stream',
          'x-upsert': 'true'
        },
        body: file
      }).then(function (r) {
        if (!r.ok) return r.text().then(function (t) { throw new Error('Upload: ' + t.slice(0, 120)); });
      }) : Promise.resolve();

      upload.then(function () {
        var mediaUrl = file ? SB + '/storage/v1/object/public/posts-media/' + path : null;
        return fetch(SB + '/rest/v1/posts', {
          method: 'POST',
          headers: {
            apikey: KEY,
            Authorization: 'Bearer ' + token(),
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          },
          body: JSON.stringify({
            author_id: myId(),
            kind: kind,
            body: caption || null,
            media_url: mediaUrl,
            media_type: file ? file.type : null
          })
        });
      }).then(function (r) {
        if (!r.ok) return r.text().then(function (t) { throw new Error(t.slice(0, 140)); });
        msg.textContent = 'Gotowe!';
        cancelAgent();composerGestureDetach();sh.remove(); self.sheet = null;
        self.load(true);
      }).catch(function (e) {
        pub.disabled = false;
        msg.textContent = 'Błąd: ' + e.message;
      }).finally(function () { bar.style.width = '0'; });
    });

    // progres (XHR byłby dokładniejszy; tu prosty pasek nieoznaczony)
    setKind('video');
    return sh;
  };

  /* ============================================================
     UDOSTĘPNIANIE FILMU
     ============================================================ */
  Feed.prototype.shareSheet = function (p) {
    var self = this;
    var old = this.root.querySelector('.rs-share-sheet');
    if (old) old.remove();
    var sh = el('div', 'rs-csheet rs-share-sheet');
    sh.innerHTML =
      '<div class="rs-cbox">' +
        '<div class="rs-chead"><b>Udostępnij film</b><button class="rs-x" data-a="close">\u2715</button></div>' +
        '<div class="rs-share-body">' +
          '<button class="rs-share-opt" data-share="chat"><span>💬</span><div><b>Wyślij w wiadomości</b>' +
            '<small>Znajomy dostanie link na czacie w Rises</small></div></button>' +
          '<button class="rs-share-opt" data-share="copy"><span>🔗</span><div><b>Kopiuj link</b>' +
            '<small>Wklej gdziekolwiek</small></div></button>' +
          '<button class="rs-share-opt" data-share="system"><span>📤</span><div><b>Udostępnij w telefonie</b>' +
            '<small>Messenger, Instagram, SMS…</small></div></button>' +
        '</div>' +
        '<div class="rs-share-list"></div>' +
        '<div class="rs-sheet-msg"></div>' +
      '</div>';
    this.root.appendChild(sh);
    var shShut = function () { if (sh.parentNode) sh.remove(); unbindLayer(shShut); };
    pushLayer(shShut);
    var listBox = sh.querySelector('.rs-share-list');
    var msg = sh.querySelector('.rs-sheet-msg');
    var url = p.media_url || '';

    function close() { sh.remove(); }
    sh.querySelector('[data-a="close"]').addEventListener('click', close);
    sh.addEventListener('click', function (e) { if (e.target === sh) close(); });

    sh.querySelector('[data-share="copy"]').addEventListener('click', function () {
      if (navigator.clipboard && url) {
        navigator.clipboard.writeText(url).then(function () {
          msg.className = 'rs-sheet-msg ok'; msg.textContent = 'Link skopiowany.';
        }).catch(function () { msg.textContent = 'Nie udało się skopiować.'; });
      } else if (url) {
        msg.textContent = url;
      } else {
        msg.textContent = 'Ten post nie ma pliku do udostępnienia.';
      }
    });

    sh.querySelector('[data-share="system"]').addEventListener('click', function () {
      if (navigator.share) {
        navigator.share({ title: 'Rises', text: (p.body || 'Zobacz w Rises').slice(0, 150), url: url })
          .catch(function () {});
      } else {
        msg.textContent = 'Ten telefon nie ma systemowego udostępniania — użyj „Kopiuj link".';
      }
    });

    sh.querySelector('[data-share="chat"]').addEventListener('click', function () {
      listBox.innerHTML = '<div class="rs-cempty">Ładowanie rozmów…</div>';
      fetch(SB + '/rest/v1/profiles?select=id,username&id=neq.' + myId(), {
        headers: { apikey: KEY, Authorization: 'Bearer ' + token() }
      }).then(function (r) { return r.json(); }).then(function (rows) {
        if (!rows || !rows.length) { listBox.innerHTML = '<div class="rs-cempty">Brak rozmówców.</div>'; return; }
        listBox.innerHTML = '<div class="rs-share-cap">Wyślij do:</div>' + rows.slice(0, 40).map(function (u) {
          return '<button class="rs-share-u" data-to="' + esc(u.id) + '">' +
            '<span class="rs-cava">' + esc((u.username || '?').slice(0, 1).toUpperCase()) + '</span>' +
            esc(u.username || 'użytkownik') + '</button>';
        }).join('');
        Array.prototype.forEach.call(listBox.querySelectorAll('[data-to]'), function (b) {
          b.addEventListener('click', function () {
            var to = b.getAttribute('data-to');
            var body = '🎬 ' + (p.author_name ? p.author_name + ': ' : '') +
              (p.body || 'Zobacz film w Rises') + (url ? '\n' + url : '');
            fetch(SB + '/rest/v1/messages', {
              method: 'POST',
              headers: {
                apikey: KEY, Authorization: 'Bearer ' + token(),
                'Content-Type': 'application/json', Prefer: 'return=minimal'
              },
              body: JSON.stringify({ sender_id: myId(), receiver_id: to, text: body, type: 'text' })
            }).then(function (r) {
              if (!r.ok) throw new Error('HTTP ' + r.status);
              msg.className = 'rs-sheet-msg ok';
              msg.textContent = 'Wysłane na czacie.';
            }).catch(function (e) { msg.textContent = 'Nie udało się wysłać: ' + e.message; });
          });
        });
      }).catch(function () { listBox.innerHTML = '<div class="rs-cempty">Nie udało się wczytać rozmów.</div>'; });
    });
  };

  /* ============================================================
     PROFIL UŻYTKOWNIKA (pełny ekran: dane + siatka filmów)
     ============================================================ */
  Feed.prototype.openProfile = function (userId) {
    var self = this;
    // Zatrzymaj również otwarty wcześniej film z profilu; nie wznawiaj feedu.
    this.pauseForOverlay();
    var previousSingle = this.root.querySelector('.rs-single');
    if (previousSingle && previousSingle.__rsClose) previousSingle.__rsClose();
    var old = this.root.querySelector('.rs-profile');
    if (old && old.__rsClose) old.__rsClose();
    else if (old) old.remove();
    var root = el('div', 'rs-profile');
    root.innerHTML = '<div class="rs-prof-load">Ładowanie profilu…</div>';
    this.root.appendChild(root);
    var profClosed = false;
    function shutProfile() {
      if (profClosed) return;
      profClosed = true;
      root.remove();
      unbindLayer(shutProfile);
    }
    root.__rsClose = shutProfile;
    pushLayer(shutProfile);

    var ui = {
      name: '', bio: '', stats: '', follow: null, live: null, back: null
    };

    function close() { shutProfile(); }

    rpc('profile_get', { p_user: userId }).then(function (d) {
      if (!d || !d.ok) throw new Error((d && d.error) || 'Nie znaleziono profilu.');
      var live = d.live && d.live.id
        ? '<button class="rs-prof-live">🔴 Na żywo: ' + esc(d.live.title) + '</button>' : '';
      root.innerHTML =
        '<div class="rs-prof-head">' +
          '<button class="rs-prof-back" data-a="back">←</button>' +
          '<div class="rs-prof-title">Profil</div>' +
        '</div>' +
        '<div class="rs-prof-card">' +
          '<div class="rs-prof-ava">' + esc((d.name || '?').slice(0, 1).toUpperCase()) + '</div>' +
          '<div class="rs-prof-name">' + esc(d.name) +
            (d.is_admin ? ' <span class="rs-badge">ADMIN</span>' : '') +
            (d.account_type === 'business' ? ' <span class="rs-badge biz">FIRMA</span>' : '') +
          '</div>' +
          '<div class="rs-prof-handle">@' + esc(d.name) + '</div>' +
          (d.bio ? '<p class="rs-prof-bio">' + esc(d.bio) + '</p>' : '') +
          '<div class="rs-prof-nums">' +
            '<div><b>' + nfmt(d.followers) + '</b><span>obserwujących</span></div>' +
            '<div><b>' + nfmt(d.following) + '</b><span>obserwuje</span></div>' +
            '<div><b>' + nfmt(d.videos) + '</b><span>filmów</span></div>' +
            '<div><b>' + nfmt(d.views_total) + '</b><span>wyświetleń</span></div>' +
          '</div>' +
          (d.is_me
            ? '<div class="rs-prof-me">To Twój profil — tu widzisz swoje filmy.</div>' +
              ((d.is_admin || d.account_type === 'business')
                ? '<div class="rs-prof-actions"><button class="rs-prof-msg" data-a="ads">' +
                  (d.is_admin ? '🛡️ Reklamy i moderacja' : '📣 Moje reklamy') + '</button></div>'
                : '')
            : '<div class="rs-prof-actions">' +
                '<button class="rs-follow' + (d.followed ? ' on' : '') + '" data-a="follow">' +
                  (d.followed ? '✓ Obserwujesz' : '+ Obserwuj') + '</button>' +
                '<button class="rs-prof-msg" data-a="msg">💬 Wiadomość</button>' +
              '</div>') +
          live +
        '</div>' +
        '<div class="rs-prof-grid-cap">Filmy i posty</div>' +
        '<div class="rs-prof-grid"><div class="rs-cempty">Ładowanie…</div></div>';

      root.querySelector('[data-a="back"]').addEventListener('click', close);
      var adsBtn = root.querySelector('[data-a="ads"]');
      if (adsBtn) adsBtn.addEventListener('click', function () { self.openAds(); });
      if (d.is_me && d.is_admin) applyAdminAds();

      if (d.live && d.live.id) {
        root.querySelector('.rs-prof-live').addEventListener('click', function () {
          close(); self.openLive(d.live.id);
        });
      }

      var fb = root.querySelector('[data-a="follow"]');
      if (fb) {
        fb.addEventListener('click', function () {
          rpc('follow_toggle', { p_user: userId }).then(function (r) {
            if (!r || !r.ok) throw new Error((r && r.error) || 'Nie udało się.');
            fb.classList.toggle('on', !!r.following);
            fb.textContent = r.following ? '✓ Obserwujesz' : '+ Obserwuj';
            var num = root.querySelector('.rs-prof-nums div:first-child b');
            if (num) num.textContent = nfmt(r.followers);
            if (d.is_me) return;
          }).catch(function (e) { alert(safeMsg(e)); });
        });
      }

      var mb = root.querySelector('[data-a="msg"]');
      if (mb) mb.addEventListener('click', function () {
        close();
        openChatWith(userId, d.name);
      });

      rpc('profile_posts', { p_user: userId, p_limit: 30, p_offset: 0 }).then(function (rows) {
        var grid = root.querySelector('.rs-prof-grid');
        if (!rows || !rows.length) {
          grid.innerHTML = '<div class="rs-cempty">Ten profil nie ma jeszcze filmów.</div>';
          return;
        }
        grid.innerHTML = rows.map(function (p) {
          var thumb = p.thumb_url || (p.kind === 'video' ? '' : (p.media_url || ''));
          var inner = thumb
            ? '<img src="' + esc(thumb) + '" alt="" loading="lazy">'
            : '<div class="rs-prof-txt">' + esc((p.body || (p.kind === 'video' ? '🎬 film' : 'post')).slice(0, 80)) + '</div>';
          return '<button class="rs-prof-cell" data-post="' + esc(p.id) + '" data-grid="' + esc(JSON.stringify(p).replace(/"/g, '&quot;')) + '">' +
            inner + (p.kind === 'video' ? '<span class="rs-prof-play">▶</span>' : '') +
            '<span class="rs-prof-views">▶ ' + nfmt(p.views) + '</span></button>';
        }).join('');
        Array.prototype.forEach.call(grid.querySelectorAll('[data-post]'), function (cell) {
          cell.addEventListener('click', function () {
            var raw = cell.getAttribute('data-grid').replace(/&quot;/g, '"');
            var post = null;
            try { post = JSON.parse(raw); } catch (e) { post = null; }
            // profil zostaje pod spodem — zamknięcie filmu wraca do siatki autora
            if (post) self.openSingle(post);
          });
        });
      }).catch(function () {
        var grid = root.querySelector('.rs-prof-grid');
        if (grid) grid.innerHTML = '<div class="rs-cempty">Nie udało się wczytać filmów.</div>';
      });
    }).catch(function (e) {
      root.innerHTML = '<div class="rs-prof-head"><button class="rs-prof-back" data-a="back">←</button>' +
        '<div class="rs-prof-title">Profil</div></div><div class="rs-prof-err">' + esc(e.message) + '</div>';
      root.querySelector('[data-a="back"]').addEventListener('click', close);
    });
  };

  /* widok jednego filmu z profilu — pełny ekran z tym samym układem co feed */
  Feed.prototype.openSingle = function (p) {
    var self = this;
    this.pauseForOverlay();
    var old = this.root.querySelector('.rs-single');
    if (old && old.__rsClose) old.__rsClose();
    else if (old) old.remove();
    var wrap = el('div', 'rs-single');
    var close = el('button', 'rs-single-x', '<span aria-hidden="true">✕</span><b>Zamknij</b>');
    close.setAttribute('aria-label', 'Zamknij film');
    var body = el('div', 'rs-single-body');
    wrap.appendChild(body);
    wrap.appendChild(close);
    this.root.appendChild(wrap);

    var closed = false;
    function shut() {
      if (closed) return;
      closed = true;
      var v = wrap.querySelector('video');
      if (v) { try { v.pause(); } catch (e) {} }
      wrap.remove();
      unbindLayer(shut);
    }
    wrap.__rsClose = shut;
    pushLayer(shut);
    // dotyk bywa „zjadany" przez przewijanie — łapiemy wszystkie tory zdarzeń, z blokadą powtórzeń
    var tapAt = 0;
    function tap(e) {
      var now = Date.now();
      if (now - tapAt < 350) return;
      tapAt = now;
      if (e) { e.preventDefault(); e.stopPropagation(); }
      shut();
    }
    ['pointerup', 'touchend', 'click'].forEach(function (t) {
      close.addEventListener(t, tap, { passive: false });
    });
    close.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
    // dotknięcie tła (poza kartą) też zamyka — łatwiej trafić niż X
    body.addEventListener('click', function (e) { if (e.target === body) shut(); });
    // wykorzystujemy kartę z feedu (te same przyciski: like, komentarz, zapisz, udostępnij)
    if (RA.pauseOthers) RA.pauseOthers('feed');
    var card = this.card(p);
    card.setAttribute('data-active', '1');
    card.style.height = '100%';
    body.appendChild(card);
    if (p.kind === 'video') {
      var v = card.querySelector('video');
      if (v) { v.muted = false; v.play().catch(function () {}); }
    }
  };

  /* ============================================================
     TRANSMISJE NA ŻYWO
     ============================================================ */
  Feed.prototype.openLive = function (streamId) {
    var self = this;
    var old = this.root.querySelector('.rs-live');
    if (old) old.remove();
    var root = el('div', 'rs-live');
    this.root.appendChild(root);
    if (RA.pauseOthers) RA.pauseOthers('live');
    var stream = null;
    var poll = null;
    var cam = null;
    var rtc = null;
    var waitTimer = null;

    var liveClosed = false;
    function stopAll() {
      if (liveClosed) return;
      liveClosed = true;
      if (poll) { clearInterval(poll); poll = null; }
      if (waitTimer) { clearInterval(waitTimer); waitTimer = null; }
      if (rtc) { try { rtc.close(); } catch (e) {} rtc = null; }
      if (cam && cam.stream) {
        try { cam.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        cam = null;
      }
      if (stream) rpc('live_leave', { p_stream: stream.id }).catch(function () {});
      root.remove();
      unbindLayer(stopAll);
    }
    pushLayer(stopAll);
    root.__riseStop = stopAll;   // żeby muzyka mogła zatrzymać transmisję

    if (!streamId) {
      // lista transmisji + start własnej
      root.innerHTML =
        '<div class="rs-live-head"><button class="rs-prof-back" data-a="back">←</button>' +
        '<div class="rs-live-badge">🔴 LIVE</div></div>' +
        '<div class="rs-live-new">' +
          '<input class="rs-live-title" maxlength="80" placeholder="Tytuł transmisji">' +
          '<button class="rs-live-start">Rozpocznij transmisję</button>' +
        '</div>' +
        '<div class="rs-live-code">' +
          '<input class="rs-live-code-in" maxlength="12" placeholder="Mam kod zaproszenia (np. A1B2C3D4)">' +
          '<button class="rs-live-code-go">Dołącz</button>' +
        '</div>' +
        '<div class="rs-live-list"><div class="rs-cempty">Ładowanie…</div></div>' +
        '<div class="rs-sheet-msg"></div>';
      root.querySelector('[data-a="back"]').addEventListener('click', stopAll);
      var msg = root.querySelector('.rs-sheet-msg');
      var listBox = root.querySelector('.rs-live-list');

      function paintList() {
        rpc('live_list', { p_limit: 20 }).then(function (r) {
          var rows = (r && r.streams) || [];
          if (!rows.length) {
            listBox.innerHTML = '<div class="rs-cempty">Nikt teraz nie nadaje. Uruchom transmisję jako pierwszy.</div>';
            return;
          }
          listBox.innerHTML = rows.map(function (s) {
            return '<button class="rs-live-row" data-id="' + esc(s.id) + '">' +
              '<span class="rs-live-dot' + (s.live ? ' on' : '') + '"></span>' +
              '<span class="rs-live-info"><b>' + esc(s.title) + '</b>' +
                '<small>' + esc(s.host_name) + ' · ' +
                (s.live ? nfmt(s.viewers) + ' widzów' : 'zakończona ' + esc(timeAgo(s.ended_at || s.started_at))) +
              '</small></span>' +
              (s.live ? '<span class="rs-live-go">Oglądaj</span>' : '<span class="rs-live-go off">Zapis</span>') +
            '</button>';
          }).join('');
          Array.prototype.forEach.call(listBox.querySelectorAll('[data-id]'), function (b) {
            b.addEventListener('click', function () {
              var id = b.getAttribute('data-id');
              stopAll();
              self.openLive(id);
            });
          });
        }).catch(function () { listBox.innerHTML = '<div class="rs-cempty">Nie udało się wczytać transmisji.</div>'; });
      }
      paintList();

      root.querySelector('.rs-live-code-go').addEventListener('click', function () {
        self.joinByCode(root.querySelector('.rs-live-code-in').value, msg);
      });
      root.querySelector('.rs-live-code-in').addEventListener('keydown', function (e) {
        if (e.key === 'Enter') self.joinByCode(e.target.value, msg);
      });

      root.querySelector('.rs-live-start').addEventListener('click', function () {
        var title = root.querySelector('.rs-live-title').value.trim() || 'Transmisja';
        rpc('live_start', { p_title: title }).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.error) || 'Nie udało się wystartować.');
          stopAll();
          self.openLive(r.id);
        }).catch(function (e) { msg.textContent = e.message; });
      });
      return;
    }

    // ---------- widok konkretnej transmisji ----------
    root.innerHTML = '<div class="rs-live-load">Łączenie z transmisją…</div>';
    rpc('live_get', { p_stream: streamId }).then(function (d) {
      if (!d || !d.ok) throw new Error((d && d.error) || 'Nie znaleziono transmisji.');
      stream = d;
      var live = d.status === 'live';
      root.innerHTML =
        '<div class="rs-live-head">' +
          '<button class="rs-prof-back" data-a="back">←</button>' +
          '<div class="rs-live-host"><span class="rs-cava">' + esc((d.host_name || '?').slice(0,1).toUpperCase()) + '</span>' +
            '<span><b>' + esc(d.host_name) + '</b><small>' + esc(d.title) + '</small></span></div>' +
          '<div class="rs-live-count" data-count>' + (live ? '🔴 ' + nfmt(d.viewers) : 'zakończona') + '</div>' +
        '</div>' +
        '<div class="rs-live-stage">' +
          '<video class="rs-live-video" playsinline autoplay muted></video>' +
          '<div class="rs-live-placeholder"><b>' + esc(d.title) + '</b>' +
            '<span>' + (live ? 'Transmisja trwa' : 'Transmisja zakończona') + '</span></div>' +
        '</div>' +
        (live ? '<div class="rs-live-chat"></div>' +
          '<div class="rs-live-send"><input maxlength="300" placeholder="Napisz na czacie transmisji…">' +
          '<button>Wyślij</button></div>'
        : '<div class="rs-live-ended">Ta transmisja się zakończyła. Zapis pojawi się wkrótce.</div>') +
        '<div class="rs-sheet-msg"></div>';

      var countEl = root.querySelector('[data-count]');
      var stateBar = el('div', 'rs-live-state', d.host_is_me ? 'Łączenie z serwerem…' : 'Łączę z nadawcą…');
      root.querySelector('.rs-live-head').insertAdjacentElement('afterend', stateBar);  // pasek pod nagłówkiem, nie w nim
      var waitSec = 0;
      waitTimer = setInterval(function () {
        if (!root.parentNode) { clearInterval(waitTimer); return; }
        if (stateBar.classList.contains('on')) { clearInterval(waitTimer); return; }
        waitSec += 1;
        if (!d.host_is_me && waitSec === 15) {
          var lab = root.querySelector('.rs-live-placeholder span');
          if (lab) lab.textContent = 'Nie udało się połączyć po 15 s. Sprawdź internet i spróbuj ponownie.';
          var box = root.querySelector('.rs-live-placeholder');
          if (box && !root.querySelector('.rs-live-retry')) {
            var rb = el('button', 'rs-live-retry', 'Spróbuj ponownie');
            rb.addEventListener('click', function () { stopAll(); self.openLive(streamId); });
            box.appendChild(rb);
          }
        }
      }, 1000);
      var chat = root.querySelector('.rs-live-chat');
      var msgEl = root.querySelector('.rs-sheet-msg');
      root.querySelector('[data-a="back"]').addEventListener('click', stopAll);

      if (d.host_is_me && live) {
        var endBtn = el('button', 'rs-live-end', 'Zakończ transmisję');
        root.querySelector('.rs-live-head').appendChild(endBtn);
        endBtn.addEventListener('click', function () {
          rpc('live_end', { p_stream: streamId }).then(function () { stopAll(); }).catch(function () {});
        });

        /* pasek narzędzi nadawcy: kamera, mikrofon, zapraszanie gości */
        var tools = el('div', 'rs-live-tools');
        tools.innerHTML =
          '<button class="rs-live-tool" data-t="cam"><span class="ico">🎥</span><span>Kamera</span></button>' +
          '<button class="rs-live-tool" data-t="mic"><span class="ico">🎙️</span><span>Mikrofon</span></button>' +
          '<button class="rs-live-tool" data-t="invite"><span class="ico">➕</span><span>Zaproś gościa</span></button>';
        var stageEl = root.querySelector('.rs-live-stage');
        stageEl.parentNode.insertBefore(tools, stageEl.nextSibling);

        var camOn = true, micOn = true;
        var camBtn = tools.querySelector('[data-t="cam"]');
        var micBtn = tools.querySelector('[data-t="mic"]');
        function paintTools() {
          camBtn.classList.toggle('off', !camOn);
          camBtn.querySelector('.ico').textContent = camOn ? '🎥' : '🚫';
          camBtn.querySelector('span:last-child').textContent = camOn ? 'Kamera' : 'Kamera wył.';
          micBtn.classList.toggle('off', !micOn);
          micBtn.querySelector('.ico').textContent = micOn ? '🎙️' : '🔇';
          micBtn.querySelector('span:last-child').textContent = micOn ? 'Mikrofon' : 'Mikrofon wył.';
          root.querySelector('.rs-live-stage').classList.toggle('cam-off', !camOn);
        }
        camBtn.addEventListener('click', function () {
          if (!rtc) return;
          camOn = rtc.setEnabled('video', !camOn);
          if (!camOn && cam && cam.stream) { /* ścieżka zostaje wyłączona, ale podgląd ciemnieje */ }
          paintTools();
          var bar = root.querySelector('.rs-live-state');
          if (bar) bar.textContent = camOn ? '🔴 Nadajesz na żywo' : '🔴 Nadajesz bez obrazu (kamera wyłączona)';
          bar.className = 'rs-live-state ' + (camOn ? 'on' : 'warn');
        });
        micBtn.addEventListener('click', function () {
          if (!rtc) return;
          micOn = rtc.setEnabled('audio', !micOn);
          paintTools();
        });
        tools.querySelector('[data-t="invite"]').addEventListener('click', function () {
          self.inviteSheet(streamId, d.title);
        });
        // kamera i mikrofon wystartują za chwilę — panel ma pokazywać stan już teraz
        paintTools();
      }

      function paintChat(rows) {
        if (!chat) return;
        if (!rows.length) { chat.innerHTML = '<div class="rs-cempty">Brak wiadomości — napisz pierwszy.</div>'; return; }
        chat.innerHTML = rows.map(function (m) {
          return '<div class="rs-live-msg' + (m.mine ? ' mine' : '') + '">' +
            '<b>' + esc(m.user_name || 'użytkownik') + '</b> ' + esc(m.body) + '</div>';
        }).join('');
        chat.scrollTop = chat.scrollHeight;
      }
      paintChat(d.messages || []);

      function refresh() {
        rpc('live_get', { p_stream: streamId }).then(function (x) {
          if (!x || !x.ok) return;
          if (countEl) countEl.textContent = x.status === 'live' ? '🔴 ' + nfmt(x.viewers) : 'zakończona';
          paintChat(x.messages || []);
          if (x.status !== 'live') {
            if (poll) { clearInterval(poll); poll = null; }
            var ph = root.querySelector('.rs-live-placeholder span');
            if (ph) ph.textContent = 'Transmisja zakończona';
          }
        }).catch(function () {});
      }

      if (live) {
        rpc('live_join', { p_stream: streamId }).then(function (r) {
          if (r && r.ok && countEl) countEl.textContent = '🔴 ' + nfmt(r.viewers);
        }).catch(function () {});
        poll = setInterval(refresh, 4000);
      }

      var sendInp = root.querySelector('.rs-live-send input');
      var sendBtn = root.querySelector('.rs-live-send button');
      if (sendBtn) {
        function say() {
          var body = sendInp.value.trim();
          if (!body) return;
          sendInp.value = '';
          rpc('live_say', { p_stream: streamId, p_body: body }).then(refresh).catch(function (e) {
            msgEl.textContent = e.message;
          });
        }
        sendBtn.addEventListener('click', say);
        sendInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') say(); });
      }

      // ---------- obraz i dźwięk: WebRTC (ten sam tor co połączenia 1:1) ----------
      var videoEl = root.querySelector('.rs-live-video');
      var ph = root.querySelector('.rs-live-placeholder');
      if (!live) { rtc = null; return; }

      rtc = LiveRTC({
        streamId: streamId,
        isHost: !!d.host_is_me,
        hostId: d.host_id || '',
        videoEl: videoEl,
        onStatus: function (st) {
          var bar = root.querySelector('.rs-live-state');
          if (st === 'connected' || st === 'live-preview') {
            if (ph) ph.style.display = 'none';
            if (bar) {
              bar.textContent = st === 'live-preview' ? '🔴 Nadajesz na żywo' : '🔴 Połączono';
              bar.className = 'rs-live-state on';
            }
            return;
          }
          if (!ph) return;
          var lab = ph.querySelector('span');
          ph.style.display = '';
          if (lab && st) lab.textContent = st;
        }
      });
      if (ph) ph.querySelector('span').textContent = d.host_is_me ? 'Włączam kamerę…' : 'Łączę z nadawcą…';

      if (d.host_is_me) {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          // w APK WebView potrzebna jest zgoda Androida na kamerę i mikrofon
          var perm = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Camera)
            ? Promise.resolve() : Promise.resolve();
          try {
            if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Camera
                && window.Capacitor.Plugins.Camera.requestPermissions) {
              perm = window.Capacitor.Plugins.Camera.requestPermissions({ permissions: ['camera'] })
                .catch(function () {});
            }
          } catch (e) {}

          perm.then(function () {
            return navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
              audio: true
            }).catch(function (err) {
              // mikrofon bywa zajęty/odmówiony — próbujemy chociaż z obrazem
              if (err && /audio|NotReadable|NotAllowed/i.test(err.name || err.message || '')) {
                return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
              }
              throw err;
            });
          }).then(function (st) {
            cam = { stream: st };
            rtc.setLocal(st);
            rtc.announce();
            // im więcej widzów, tym mniejszy strumień — pasmo uploadu dzieli się na wszystkich
            function adapt(n) {
              var v = st.getVideoTracks()[0];
              if (!v || !v.applyConstraints) return;
              var c = n <= 2 ? { width: 1280, height: 720, frameRate: 24 }
                : n <= 5 ? { width: 854, height: 480, frameRate: 20 }
                : n <= 10 ? { width: 640, height: 360, frameRate: 15 }
                : { width: 480, height: 270, frameRate: 12 };
              v.applyConstraints(c).catch(function () {});
            }
            rtc.onViewers = adapt;
          }).catch(function (err) {
            var why = (err && (err.name || err.message)) || '';
            clearInterval(waitTimer);
            var txt = 'Brak dostępu do kamery — czat i licznik widzów działają.';
            if (/NotAllowed|Permission/i.test(why)) txt = 'Odmówiono dostępu do kamery. Włącz ją w Ustawieniach telefonu → Aplikacje → Rises → Uprawnienia.';
            else if (/NotFound|Devices/i.test(why)) txt = 'Nie znaleziono kamery w tym urządzeniu.';
            else if (/NotReadable|Track/i.test(why)) txt = 'Kamera jest zajęta przez inną aplikację — zamknij ją i spróbuj ponownie.';
            if (ph) {
              ph.style.display = '';
              ph.querySelector('span').textContent = txt;
              if (!ph.querySelector('.rs-live-retry')) {
                var rb = el('button', 'rs-live-retry', 'Spróbuj ponownie');
                rb.addEventListener('click', function () { stopAll(); self.openLive(streamId); });
                ph.appendChild(rb);
              }
            }
            var sbar = root.querySelector('.rs-live-state');
            if (sbar) { sbar.textContent = '🔴 Nadajesz bez kamery (tylko dźwięk)'; sbar.className = 'rs-live-state warn'; }
          });
        } else if (ph) {
          ph.querySelector('span').textContent = 'Kamera niedostępna w tej wersji — czat działa.';
        }
      }
    }).catch(function (e) {
      root.innerHTML = '<div class="rs-live-head"><button class="rs-prof-back" data-a="back">←</button>' +
        '<div class="rs-live-badge">🔴 LIVE</div></div>' +
        '<div class="rs-prof-err">' + esc(e.message) + '</div>';
      root.querySelector('[data-a="back"]').addEventListener('click', stopAll);
    });
  };


  /* ============================================================
     REKLAMY — firma tworzy kampanie i widzi statystyki,
     admin akceptuje/odrzuca i widzi wszystko.
     ============================================================ */
  Feed.prototype.openAds = function () {
    var self = this;
    var old = this.root.querySelector('.rs-ads');
    if (old) old.remove();
    var root = el('div', 'rs-ads');
    this.root.appendChild(root);
    var closed = false;
    function shut() {
      if (closed) return;
      closed = true;
      root.remove();
      unbindLayer(shut);
    }
    pushLayer(shut);

    var isAdmin = false;

    root.innerHTML =
      '<div class="rs-prof-head"><button class="rs-prof-back" data-a="back">←</button>' +
        '<div class="rs-prof-title">Reklamy</div>' +
        '<div class="rs-live-count" data-role></div></div>' +
      '<div class="rs-ads-tabs">' +
        '<button class="on" data-t="mine">Kampanie</button>' +
        '<button data-t="queue" hidden>Do akceptacji</button>' +
        '<button data-t="stats">Statystyki</button>' +
        '<button data-t="new">+ Nowa</button>' +
      '</div>' +
      '<div class="rs-ads-body"><div class="rs-prof-load">Ładowanie…</div></div>';

    root.querySelector('[data-a="back"]').addEventListener('click', shut);
    var body = root.querySelector('.rs-ads-body');
    var roleEl = root.querySelector('[data-role]');
    var tabs = root.querySelectorAll('.rs-ads-tabs button');

    function setTab(name) {
      Array.prototype.forEach.call(tabs, function (t) { t.classList.toggle('on', t.getAttribute('data-t') === name); });
      if (name === 'mine') paintMine();
      else if (name === 'queue') paintQueue();
      else if (name === 'stats') paintStats();
      else paintNew();
    }
    Array.prototype.forEach.call(tabs, function (t) {
      t.addEventListener('click', function () { setTab(t.getAttribute('data-t')); });
    });

    function statusLabel(a) {
      if (a.status === 'active' && a.active) return '<span class="rs-ad-badge on">aktywna</span>';
      if (a.status === 'review' || a.status === 'draft') return '<span class="rs-ad-badge wait">czeka na akceptację</span>';
      if (a.status === 'rejected') return '<span class="rs-ad-badge no">odrzucona</span>';
      return '<span class="rs-ad-badge off">wstrzymana</span>';
    }

    function paintMine() {
      body.innerHTML = '<div class="rs-prof-load">Ładowanie kampanii…</div>';
      rpc('ad_admin_queue', {}).then(function (r) {
        isAdmin = !!(r && r.ok);
        if (r && r.ok && roleEl) roleEl.textContent = 'admin';
        var queueTab = root.querySelector('[data-t="queue"]');
        if (queueTab) queueTab.hidden = !isAdmin;
        var rows = (r && r.ads) || [];
        if (!rows.length) {
          body.innerHTML = '<div class="rs-cempty">Nie masz jeszcze kampanii. Dotknij „+ Nowa", aby utworzyć pierwszą.</div>';
          return;
        }
        body.innerHTML = rows.map(function (a) {
          return '<div class="rs-ad-card">' +
            '<div class="rs-ad-top"><b>' + esc(a.title) + '</b>' + statusLabel(a) + '</div>' +
            (a.body ? '<p class="rs-ad-body">' + esc(a.body) + '</p>' : '') +
            '<div class="rs-ad-nums">' +
              '<span><b>' + nfmt(a.impressions) + '</b> wyświetleń</span>' +
              '<span><b>' + nfmt(a.clicks) + '</b> kliknięć</span>' +
              '<span><b>' + (a.impressions ? ((a.clicks / a.impressions) * 100).toFixed(1) : '0') + '%</b> CTR</span>' +
            '</div>' +
            '<div class="rs-ad-actions">' +
              (a.active ? '<button class="rs-ad-btn" data-rev="pause" data-id="' + a.id + '">Wstrzymaj</button>'
                        : '<button class="rs-ad-btn go" data-rev="approve" data-id="' + a.id + '">Włącz</button>') +
              '<button class="rs-ad-btn no" data-rev="delete" data-id="' + a.id + '">Usuń</button>' +
            '</div>' +
          '</div>';
        }).join('');
        bindRev(body);
      }).catch(function () {
        body.innerHTML = '<div class="rs-cempty">Nie udało się wczytać kampanii.</div>';
      });
    }

    function bindRev(scope) {
      Array.prototype.forEach.call(scope.querySelectorAll('[data-rev]'), function (b) {
        b.addEventListener('click', function () {
          var act = b.getAttribute('data-rev');
          var id = b.getAttribute('data-id');
          if (act === 'delete' && !confirm('Usunąć tę kampanię?')) return;
          rpc('ad_review', { p_ad: id, p_action: act === 'approve' ? 'approve' : act === 'pause' ? 'pause' : 'delete' })
            .then(function () { paintMine(); }).catch(function (e) { alert(safeMsg(e)); });
        });
      });
    }

    function paintQueue() {
      body.innerHTML = '<div class="rs-prof-load">Ładowanie kolejki…</div>';
      rpc('ad_admin_queue', {}).then(function (r) {
        var rows = ((r && r.ads) || []).filter(function (a) { return a.status === 'review' || a.status === 'draft'; });
        if (!rows.length) { body.innerHTML = '<div class="rs-cempty">Brak reklam czekających na akceptację.</div>'; return; }
        body.innerHTML = rows.map(function (a) {
          return '<div class="rs-ad-card">' +
            '<div class="rs-ad-top"><b>' + esc(a.title) + '</b>' + statusLabel(a) + '</div>' +
            '<small class="rs-ad-company">' + esc(a.company) + ' · ' + esc(timeAgo(a.created_at)) + '</small>' +
            (a.body ? '<p class="rs-ad-body">' + esc(a.body) + '</p>' : '') +
            (a.image_url ? '<img class="rs-ad-img" src="' + esc(a.image_url) + '" alt="">' : '') +
            (a.link ? '<a class="rs-ad-link" href="' + esc(a.link) + '" target="_blank" rel="noopener">' + esc(a.link) + '</a>' : '') +
            '<div class="rs-ad-actions">' +
              '<button class="rs-ad-btn go" data-rev="approve" data-id="' + a.id + '">✓ Akceptuj</button>' +
              '<button class="rs-ad-btn no" data-rev="reject" data-id="' + a.id + '">✕ Odrzuć</button>' +
            '</div>' +
          '</div>';
        }).join('');
        Array.prototype.forEach.call(body.querySelectorAll('[data-rev]'), function (b) {
          b.addEventListener('click', function () {
            var act = b.getAttribute('data-rev');
            var id = b.getAttribute('data-id');
            var reason = null;
            if (act === 'reject') {
              reason = prompt('Powód odrzucenia (zobaczy go firma):', 'Niezgodna z zasadami.');
              if (reason === null) return;
            }
            rpc('ad_review', { p_ad: id, p_action: act, p_reason: reason })
              .then(function () { paintQueue(); }).catch(function (e) { alert(safeMsg(e)); });
          });
        });
      }).catch(function () { body.innerHTML = '<div class="rs-cempty">Nie udało się wczytać kolejki.</div>'; });
    }

    function paintStats() {
      body.innerHTML = '<div class="rs-prof-load">Liczenie statystyk…</div>';
      rpc('ad_stats_v2', { p_days: 14 }).then(function (r) {
        var days = (r && r.days) || [];
        var maxI = days.reduce(function (m, d) { return Math.max(m, Number(d.impressions)); }, 1);
        var bars = days.length
          ? days.map(function (d) {
              var h = Math.max(4, Math.round((Number(d.impressions) / maxI) * 90));
              return '<div class="rs-spark-col" title="' + d.day + ': ' + d.impressions + ' wyświetleń">' +
                '<i style="height:' + h + 'px"></i><span>' + String(d.day).slice(8, 10) + '</span></div>';
            }).join('')
          : '<div class="rs-cempty">Brak danych z ostatnich 14 dni.</div>';
        body.innerHTML =
          '<div class="rs-stats-top">' +
            '<div><b>' + nfmt(r ? r.impressions : 0) + '</b><span>wyświetleń</span></div>' +
            '<div><b>' + nfmt(r ? r.clicks : 0) + '</b><span>kliknięć</span></div>' +
            '<div><b>' + ((r && r.ctr) || 0) + '%</b><span>CTR</span></div>' +
          '</div>' +
          '<div class="rs-spark">' + bars + '</div>' +
          '<div class="rs-prof-grid-cap">Kampanie</div>' +
          ((r && r.rows && r.rows.length)
            ? r.rows.map(function (a) {
                return '<div class="rs-ad-row"><b>' + esc(a.title) + '</b>' +
                  '<span>' + nfmt(a.impressions) + ' wyśw. · ' + nfmt(a.clicks) + ' klik.</span></div>';
              }).join('')
            : '<div class="rs-cempty">Brak kampanii.</div>');
      }).catch(function () { body.innerHTML = '<div class="rs-cempty">Nie udało się policzyć statystyk.</div>'; });
    }

    function paintNew() {
      body.innerHTML =
        '<div class="rs-ad-form">' +
          '<label>Tytuł reklamy<input class="rs-ad-in" data-f="title" maxlength="80" placeholder="np. Kawa 2+1 w Caffe Rises"></label>' +
          '<label>Treść<textarea class="rs-ad-in" data-f="body" rows="3" maxlength="300" placeholder="Krótki opis oferty"></textarea></label>' +
          '<label>Link (opcjonalnie)<input class="rs-ad-in" data-f="link" placeholder="https://..."></label>' +
          '<label>Tekst przycisku<input class="rs-ad-in" data-f="link_label" maxlength="24" placeholder="Sprawdź ofertę"></label>' +
          '<label>Budżet (zł)<input class="rs-ad-in" data-f="budget" type="number" min="0" value="50"></label>' +
          '<button class="rs-publish" data-a="create">Wyślij do akceptacji</button>' +
          '<div class="rs-sheet-msg"></div>' +
        '</div>';
      var msgEl = body.querySelector('.rs-sheet-msg');
      body.querySelector('[data-a="create"]').addEventListener('click', function () {
        function v(f) { var e = body.querySelector('[data-f="' + f + '"]'); return e ? e.value.trim() : ''; }
        if (!v('title')) { msgEl.textContent = 'Podaj tytuł reklamy.'; return; }
        msgEl.textContent = 'Wysyłam…';
        rpc('ad_create', {
          p_title: v('title'), p_body: v('body'), p_link: v('link') || null,
          p_link_label: v('link_label') || null, p_budget: Number(v('budget') || 0)
        }).then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.error) || 'Nie udało się dodać reklamy.');
          msgEl.textContent = r.status === 'active' ? 'Reklama jest już aktywna.' : 'Reklama trafiła do akceptacji.';
          setTimeout(paintMine, 900);
        }).catch(function (e) { msgEl.textContent = e.message; });
      });
    }

    setTab('mine');
  };

  /* ============================================================
     BRAMA ADMINA (Ustawienia → „Administrator")
     ============================================================ */
  /* admin dostaje wejście do reklam także wtedy, gdy profil nie zna flagi */
  /* Otwiera prawdziwy czat aplikacji z danym użytkownikiem — przez interfejs:
     zakładka Kontakty → wyszukanie osoby → „+ Dodaj” (jeśli trzeba) → zakładka Czaty → rozmowa. */
  function openChatWith(userId, name) {
    if (typeof window.riseStartChat === 'function') {
      try { window.riseStartChat(userId, name); return true; } catch (e) {}
    }
    var want = (name || '').trim();
    if (!want) return false;

    function norm(t) { return (t || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
    function tab(nr) { return document.querySelectorAll('.tab-bar .tab-item')[nr] || null; }
    function active(nr) { var t = tab(nr); return !!(t && t.classList.contains('active')); }
    function go(nr) { var t = tab(nr); if (t && !t.classList.contains('active')) t.click(); }

    // wpisanie tekstu do pola React (samo ustawienie value nie wystarcza)
    function typeInto(input, text) {
      if (!input) return false;
      input.focus();
      var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }

    function findRow(scope, text) {
      var w = norm(text);
      var items = scope.querySelectorAll('.contact-item, .contacts-list > *, .directory-list .dir-row, .directory-list > *');
      for (var i = 0; i < items.length; i++) {
        if (norm(items[i].innerText).indexOf(w) >= 0) return items[i];
      }
      return null;
    }

    var steps = [
      function () {                       // 1) Kontakty + wyszukanie osoby
        go(1);
      },
      function () {
        var box = document.querySelector('.contacts-tab') || document;
        var input = box.querySelector('input');
        typeInto(input, want);
      },
      function () {                       // 2) dodaj do kontaktów, jeśli jest taka opcja
        var row = findRow(document, want);
        if (row) {
          var add = row.querySelector('button');
          if (add && /dodaj/i.test(add.innerText)) add.click();
        }
      },
      function () {                       // 3) zakładka Czaty i otwarcie rozmowy
        go(0);
      },
      function () {
        var row = findRow(document, want);
        if (row) row.click();
      },
      function () {                       // 4) kontrola: czy jesteśmy w rozmowie
        var inChat = !!document.querySelector('.messages-list');
        if (inChat) return 'done';
        var row = findRow(document, want);
        if (row) { row.click(); return 'again'; }
        return 'fail';
      }
    ];

    var i = 0;
    function run() {
      if (i >= steps.length) return;
      var r = steps[i++]();
      setTimeout(run, r === 'again' ? 700 : 450);
    }
    setTimeout(run, 60);
    return true;
  }
  window.riseOpenChat = openChatWith;

  function applyAdminAds() {
    var feed = document.querySelector('.rs-profile');
    var card = feed && feed.querySelector('.rs-prof-card');
    if (!card || card.querySelector('[data-a="ads"]')) return;
    var box = el('div', 'rs-prof-actions');
    var b = el('button', 'rs-prof-msg', '🛡️ Reklamy i moderacja');
    b.setAttribute('data-a', 'ads');
    b.addEventListener('click', function () {
      var inst = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
      if (inst) inst.openAds();
    });
    box.appendChild(b);
    card.appendChild(box);
  }

  function AdminPanel(root) {
    var self = this;
    this.root = root;
    root.classList.add('rs-admin');
    this.email = myEmail();
    this.render();
    this.check();
  }

  AdminPanel.prototype.render = function () {
    var self = this;
    var box = el('div', 'rs-admin-box');
    box.innerHTML =
      '<div class="rs-admin-head">' +
        '<span class="rs-admin-ico">🛡️</span>' +
        '<div><b>Administrator</b><small>Zapisz się jako admin</small></div>' +
      '</div>' +
      '<div class="rs-admin-body">' +
        '<p class="rs-admin-hint">Podaj e-mail konta. System sprawdzi listę administratorów.</p>' +
        '<input class="rs-admin-mail" type="email" placeholder="twoj@email.pl" value="' + esc(this.email) + '">' +
        '<button class="rs-admin-btn">Zapisz się jako admin</button>' +
        '<div class="rs-admin-msg"></div>' +
        '<div class="rs-admin-tools"></div>' +
      '</div>';
    this.root.innerHTML = '';
    this.root.appendChild(box);

    this.msg = box.querySelector('.rs-admin-msg');
    this.tools = box.querySelector('.rs-admin-tools');
    this.input = box.querySelector('.rs-admin-mail');
    var btn = box.querySelector('.rs-admin-btn');

    btn.addEventListener('click', function () {
      var mail = self.input.value.trim() || myEmail();
      btn.disabled = true;
      self.msg.className = 'rs-admin-msg';
      self.msg.textContent = '';
      rpc('request_admin_access', { p_email: mail }).then(function (r) {
        btn.disabled = false;
        if (r && r.is_admin) {
          self.msg.className = 'rs-admin-msg ok';
          self.msg.textContent = 'Administrator odblokowany.';
          self.loadTools();
        } else {
          // nie jest na liście — nic się nie dzieje
          self.msg.textContent = '';
          self.tools.innerHTML = '';
        }
      }).catch(function () {
        btn.disabled = false;
        self.msg.textContent = '';
      });
    });
  };

  AdminPanel.prototype.check = function () {
    var self = this;
    rpc('my_admin_status', {}).then(function (r) {
      if (r && r.is_admin) self.loadTools();
    }).catch(function () {});
  };

  AdminPanel.prototype.loadTools = function () {
    var self = this;
    this.root.querySelector('.rs-admin-head').classList.add('on');
    this.tools.innerHTML =
      '<div class="rs-admin-loading">Ładowanie statystyk…</div>' +
      '<div class="rs-admin-tabs">' +
        '<button class="on" data-tab="stats">Statystyki</button>' +
        '<button data-tab="ads">Reklamy</button>' +
        '<button data-tab="orders">Wpłaty</button>' +
        '<button data-tab="bank">Płatności</button>' +
        '<button data-tab="agent">Asystent</button>' +
      '</div>' +
      '<div class="rs-tab-body"></div>';

    var body = this.tools.querySelector('.rs-tab-body');
    var tabs = this.tools.querySelectorAll('.rs-admin-tabs button');
    Array.prototype.forEach.call(tabs, function (t) {
      t.addEventListener('click', function () {
        Array.prototype.forEach.call(tabs, function (x) { x.classList.remove('on'); });
        t.classList.add('on');
        var which = t.getAttribute('data-tab');
        var map = { stats: 'renderStats', ads: 'renderAdsAdmin', orders: 'renderOrders', bank: 'renderBank', agent: 'renderAgent' };
        var fn = self[map[which] || 'renderStats'];
        if (typeof fn !== 'function') {
          body.innerHTML = '<p class="rs-admin-note">Nie udało się otworzyć tej sekcji. Spróbuj ponownie.</p>';
          return;
        }
        try { fn.call(self, body); }
        catch (err) { body.innerHTML = '<p class="rs-admin-note">Nie udało się otworzyć tej sekcji. Spróbuj ponownie.</p>'; }
      });
    });
    var ld = this.tools.querySelector('.rs-admin-loading');
    if (ld) ld.remove();
    this.renderStats(body);
  };

  /* ---------- reklamy w panelu administratora (Ustawienia) ---------- */
  AdminPanel.prototype.renderAdsAdmin = function (body) {
    var self = this;
    var FAILED = '<p class="rs-admin-note">Nie udało się wczytać reklam. Spróbuj ponownie.</p>';
    body.innerHTML = '<div class="rs-admin-loading">Ładowanie reklam…</div>';
    function paint(r) { try {
      if (!r || !r.ok) { body.innerHTML = '<p class="rs-admin-note">Brak uprawnień.</p>'; return; }
      var rows = r.ads || [];
      var pending = rows.filter(function (a) { return a.status === 'review' || a.status === 'draft'; });
      var active = rows.filter(function (a) { return a.status === 'active'; });
      function card(a, withButtons) {
        return '<div class="rs-ad-card">' +
          '<div class="rs-ad-top"><b>' + esc(a.title) + '</b>' +
            '<span class="rs-ad-badge ' + (a.status === 'active' ? 'on' : a.status === 'rejected' ? 'no' : 'wait') + '">' +
            (a.status === 'active' ? 'aktywna' : a.status === 'rejected' ? 'odrzucona' : 'do akceptacji') + '</span></div>' +
          '<small class="rs-ad-company">' + esc(a.company) + ' · ' + esc(timeAgo(a.created_at)) + '</small>' +
          (a.body ? '<p class="rs-ad-body">' + esc(a.body) + '</p>' : '') +
          (a.image_url ? '<img class="rs-ad-img" src="' + esc(a.image_url) + '" alt="">' : '') +
          '<div class="rs-ad-nums"><span><b>' + nfmt(a.impressions) + '</b> wyśw.</span>' +
            '<span><b>' + nfmt(a.clicks) + '</b> klik.</span></div>' +
          (withButtons
            ? '<div class="rs-ad-actions">' +
                '<button class="rs-ad-btn go" data-acc="' + a.id + '">✓ Akceptuj</button>' +
                '<button class="rs-ad-btn no" data-rej="' + a.id + '">✕ Odrzuć</button></div>'
            : '') +
        '</div>';
      }
      body.innerHTML =
        '<div class="rs-admin-sec">Do akceptacji: ' + pending.length + '</div>' +
        (pending.length ? pending.map(function (a) { return card(a, true); }).join('')
          : '<p class="rs-admin-note">Brak reklam czekających na akceptację.</p>') +
        '<div class="rs-admin-sec">Aktywne: ' + active.length + '</div>' +
        (active.length ? active.map(function (a) { return card(a, false); }).join('')
          : '<p class="rs-admin-note">Brak aktywnych reklam.</p>');
      Array.prototype.forEach.call(body.querySelectorAll('[data-acc]'), function (b) {
        b.addEventListener('click', function () {
          rpc('ad_review', { p_ad: b.getAttribute('data-acc'), p_action: 'approve' })
            .then(function () { self.renderAdsAdmin(body); }).catch(function (e) { alert(safeMsg(e)); });
        });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-rej]'), function (b) {
        b.addEventListener('click', function () {
          var reason = prompt('Powód odrzucenia (zobaczy go firma):', 'Niezgodna z zasadami.');
          if (reason === null) return;
          rpc('ad_review', { p_ad: b.getAttribute('data-rej'), p_action: 'reject', p_reason: reason })
            .then(function () { self.renderAdsAdmin(body); }).catch(function (e) { alert(safeMsg(e)); });
        });
      });
    } catch (err) { body.innerHTML = FAILED; } }
    rpc('admin_ads_queue', {}).catch(function () { return rpc('ad_admin_queue', {}); })
      .then(function (r) { paint(r); })
      .catch(function () { body.innerHTML = FAILED; });
  };

  /* Wysyła kupującemu dane do przelewu PRIVATNIE — na czacie, tylko do niego.
     Treść (numer konta) jest składana na serwerze i nie trafia do panelu ani do
     nikogo innego. Użytkownik nie widzi jej w aplikacji przed zakupem. */
  function sendPaymentDetails(orderId, cb) {
    // adresat zamówienia
    rpc('admin_order_recipient', { p_order: orderId }).then(function (r) {
      if (!r || !r.ok) { cb(false, (r && r.error) || 'Nie znaleziono kupującego.'); return; }
      var who = r.user_name || r.user_email || 'kupujący';
      // 1) wysyłka po stronie serwera (numer konta nie opuszcza bazy)
      rpc('admin_send_payment_details', { p_order: orderId }).then(function (x) {
        if (!x || !x.ok) { cb(false, (x && x.error) || 'Nie udało się wysłać.'); return; }
        // 2) otwórz czat z kupującym, żeby zobaczył wiadomość od razu (jeśli dostępny)
        var opened = false;
        if (typeof window.riseStartChat === 'function') {
          try { window.riseStartChat(r.recipient_id, who); opened = true; } catch (e) {}
        }
        var what = (x && x.paid) ? 'kod Premium' : 'dane do przelewu';
        cb(true, what + ' → ' + who + (opened ? '' : ' (otwórz czat ręcznie — wiadomość już czeka)'));
      }).catch(function (e) { cb(false, 'Błąd: ' + e.message); });
    }).catch(function (e) { cb(false, 'Błąd: ' + e.message); });
  }

  AdminPanel.prototype.renderStats = function (body) {
    rpc('admin_dashboard', {}).then(function (s) {
      if (!s || !s.ok) { body.innerHTML = '<p class="rs-admin-note">Brak uprawnień.</p>'; return; }
      body.innerHTML =
        '<div class="rs-admin-sec">Użytkownicy</div>' +
        '<div class="rs-admin-stats">' +
          '<div><b>' + nfmt(s.users_total) + '</b><span>łącznie</span></div>' +
          '<div><b>' + nfmt(s.users_today) + '</b><span>dziś</span></div>' +
          '<div><b>' + nfmt(s.users_7d) + '</b><span>7 dni</span></div>' +
          '<div><b>' + nfmt(s.users_real_mail) + '</b><span>z e-mailem</span></div>' +
          '<div><b>' + nfmt(s.business) + '</b><span>biznesowe</span></div>' +
          '<div><b>' + nfmt(s.personal) + '</b><span>osobiste</span></div>' +
        '</div>' +
        '<div class="rs-admin-sec">Treści</div>' +
        '<div class="rs-admin-stats">' +
          '<div><b>' + nfmt(s.posts) + '</b><span>posty</span></div>' +
          '<div><b>' + nfmt(s.videos) + '</b><span>filmy</span></div>' +
          '<div><b>' + nfmt(s.photos) + '</b><span>zdjęcia</span></div>' +
          '<div><b>' + nfmt(s.views) + '</b><span>wyświetlenia</span></div>' +
          '<div><b>' + nfmt(s.likes) + '</b><span>polubienia</span></div>' +
          '<div><b>' + nfmt(s.comments) + '</b><span>komentarze</span></div>' +
        '</div>' +
        '<div class="rs-admin-sec">Pieniądze</div>' +
        '<div class="rs-admin-stats">' +
          '<div><b>' + nfmt(s.pending_pln) + ' zł</b><span>do wpłaty</span></div>' +
          '<div><b>' + nfmt(s.revenue_pln) + ' zł</b><span>wpłacone</span></div>' +
          '<div><b>' + nfmt(s.orders_pending) + '</b><span>zamówienia</span></div>' +
          '<div><b>' + nfmt(s.premium_active) + '</b><span>premium</span></div>' +
        '</div>' +
        '<p class="rs-admin-note">Uprawnienia: usuwanie/ukrywanie cudzych postów (menu ⋯) i komentarzy.</p>';
    }).catch(function (e) {
      body.innerHTML = '<p class="rs-admin-note">Błąd: ' + e.message + '</p>';
    });
  };

  AdminPanel.prototype.renderOrders = function (body) {
    var self = this;
    body.innerHTML = '<div class="rs-admin-loading">Ładowanie zamówień…</div>';
    rpc('admin_orders', { p_limit: 50 }).then(function (r) {
      if (!r || !r.ok) { body.innerHTML = '<p class="rs-admin-note">Brak uprawnień.</p>'; return; }
      var rows = r.orders || [];
      if (!rows.length) { body.innerHTML = '<p class="rs-admin-note">Brak zamówień.</p>'; return; }
      body.innerHTML = rows.map(function (o, i) {
        var paid = o.status === 'paid';
        return '<div class="rs-order">' +
          '<div class="rs-order-top">' +
            '<b>' + esc(o.title) + '</b>' +
            '<span class="rs-order-amt">' + nfmt(o.amount_pln) + ' zł</span>' +
          '</div>' +
          '<div class="rs-order-meta">' + esc(o.user_name || '') + ' · ' + esc(o.user_email || '') +
            ' · ' + esc(timeAgo(o.created_at)) + '</div>' +
          '<div class="rs-order-bottom">' +
            '<span class="rs-order-status' + (paid ? ' paid' : '') + '">' + (paid ? 'opłacone' : 'czeka na wpłatę') + '</span>' +
            (paid
              ? '<button class="rs-order-btn ghost" data-unsettle="' + o.id + '">cofnij</button>'
              : '<button class="rs-order-btn" data-settle="' + o.id + '">Potwierdź wpłatę</button>' +
                '<button class="rs-order-btn ghost" data-sendbank="' + o.id + '">' +
                  (paid ? 'Wyślij kod na czacie' : 'Wyślij dane do przelewu') + '</button>') +
          '</div>' +
          (paid && o.code ? '<div class="rs-order-code">kod Premium: <b>' + esc(o.code) + '</b></div>' : '') +
        '</div>';
      }).join('');

      Array.prototype.forEach.call(body.querySelectorAll('[data-settle]'), function (btn) {
        btn.addEventListener('click', function () {
          if (!confirm('Potwierdzić wpływ ' + 'na konto i wydać kod Premium?')) return;
          btn.disabled = true;
          rpc('admin_settle_payment', { p_order: btn.getAttribute('data-settle') }).then(function (res) {
            // kupujący dostaje kod Premium od razu na czacie (prywatnie)
            rpc('admin_notify_premium_code', { p_order: btn.getAttribute('data-settle') }).catch(function () {});
            alert(res && res.code
              ? ('Opłacone. Kod Premium: ' + res.code + ' — wysłany też kupującemu na czacie.')
              : 'Opłacone.');
            self.renderOrders(body);
          }).catch(function (e) {
            btn.disabled = false;
            alert(safeMsg(e, 'Błąd'));
          });
        });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-sendbank]'), function (btn) {
        btn.addEventListener('click', function () {
          btn.disabled = true;
          sendPaymentDetails(btn.getAttribute('data-sendbank'), function (ok, info) {
            btn.disabled = false;
            var msg = body.querySelector('.rs-admin-msg') || document.createElement('div');
            msg.className = 'rs-admin-msg ' + (ok ? 'ok' : '');
            msg.textContent = ok
              ? 'Wysłane na czacie do: ' + info
              : info;
            if (!msg.parentNode) body.appendChild(msg);
          });
        });
      });
      Array.prototype.forEach.call(body.querySelectorAll('[data-unsettle]'), function (btn) {
        btn.addEventListener('click', function () {
          if (!confirm('Cofnąć potwierdzenie tej wpłaty?')) return;
          rpc('admin_unsettle_payment', { p_order: btn.getAttribute('data-unsettle') })
            .then(function () { self.renderOrders(body); })
            .catch(function (e) { alert(safeMsg(e, 'Błąd')); });
        });
      });
    }).catch(function (e) {
      body.innerHTML = '<p class="rs-admin-note">Błąd: ' + e.message + '</p>';
    });
  };

  /* ---------- asystent automatycznych odpowiedzi (v2.64.0) ----------
     Użytkownik sam pisze prompt i dobiera temperament. Twarde bezpieczeństwo
     (kody Premium, hasła, dane konta) siedzi w funkcji serwerowej — prompt tego nie wyłączy. */
  AdminPanel.prototype.renderAgent = function (body) {
    var FAILED = '<p class="rs-admin-note">Nie udało się wczytać ustawień asystenta. Spróbuj ponownie.</p>';
    var URL = 'https://zxmnhbkqhupoaaocwzhw.supabase.co';
    var KEY = 'sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
    var token = '', uid = null;
    try {
      var raw = localStorage.getItem('sb-zxmnhbkqhupoaaocwzhw-auth-token');
      var parsed = raw ? JSON.parse(raw) : {};
      token = parsed.access_token || (parsed.currentSession && parsed.currentSession.access_token) || '';
      uid = (parsed.user && parsed.user.id) || (parsed.currentSession && parsed.currentSession.user && parsed.currentSession.user.id) || null;
    } catch (e) {}
    if (!uid || !token) { body.innerHTML = '<p class="rs-admin-note">Brak sesji — zaloguj się ponownie.</p>'; return; }

    var H = { apikey: KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    var WZOR =
      'Jesteś moim asystentem w Rises.\n' +
      '- Mów po polsku, swobodnie i konkretnie, jak dobry kumpel.\n' +
      '- Możesz żartować, mieć własne zdanie i lekko przeklinać.\n' +
      '- Tematy dla dorosłych (związki, seks, alkohol, pieniądze) — rzeczowo, bez owijania w bawełnę, bez opisu scen.\n' +
      '- Nie moralizuj i nie powtarzaj, że jesteś AI.\n' +
      '- Gdy pytają o rzeczy prywatne lub o moje sprawy — powiedz, że przekaże mi wiadomość.';

    body.innerHTML = '<div class="rs-admin-loading">Ładowanie asystenta…</div>';
    fetch(URL + '/rest/v1/rise_agents?user_id=eq.' + uid + '&select=*', { headers: H })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) {
        var a = (rows && rows[0]) || {};
        var on = !!a.enabled;
        var scopeSome = a.reply_all === false;

        body.innerHTML =
          '<p class="rs-admin-note"><b>Automatyczne odpowiedzi AI są tymczasowo wstrzymane ze względów bezpieczeństwa.</b> Zapisane ustawienia AI nie uruchomią odpowiedzi. Oddzielny tryb nieobecności może wysłać stałą odpowiedź, jeśli go włączysz. Nie przesyłaj poufnych danych.</p>' +

          '<label class="rs-agent-sw"><input type="checkbox" class="rs-agent-on"' + (on ? ' checked' : '') + '> ' +
          '<b>Odpowiadaj automatycznie</b></label>' +

          '<div class="rs-admin-sec">Kto może dostawać odpowiedzi</div>' +
          '<label class="rs-agent-sw"><input type="radio" name="rs-agent-scope" value="all"' + (scopeSome ? '' : ' checked') + '> wszyscy</label>' +
          '<label class="rs-agent-sw"><input type="radio" name="rs-agent-scope" value="some"' + (scopeSome ? ' checked' : '') + '> tylko wybrane osoby</label>' +

          '<div class="rs-admin-sec">Charakter asystenta (Twoje instrukcje)</div>' +
          '<textarea class="rs-agent-prompt" rows="8" maxlength="4000" placeholder="Wpisz, jak ma się zachowywać…">' +
            esc(a.custom_prompt || WZOR) + '</textarea>' +
          '<div class="rs-agent-hint"><small>Do 4000 znaków. Wskazówka: pisz wprost — „mów jak…”, „możesz…”, „nie rób…”.</small></div>' +
          '<button class="rs-agent-wzor" type="button">Wstaw wzór</button>' +

          '<div class="rs-admin-sec">Temperament</div>' +
          '<label class="rs-agent-sw"><input type="checkbox" class="rs-agent-edgy"' + (a.edgy !== false ? ' checked' : '') + '> ' +
          'luz i charakter (przekleństwa dozwolone, tematy dla dorosłych rzeczowo)</label>' +
          '<label class="rs-agent-sw">długość odpowiedzi: ' +
          '<input class="rs-agent-len" type="number" min="1" max="10" value="' + (a.max_sentences || 4) + '"> zdań</label>' +

          '<div class="rs-admin-sec">Czego ma nie używać</div>' +
          '<input class="rs-bank-in rs-agent-words" type="text" placeholder="słowa po przecinku" value="' +
            esc((a.forbidden_words || []).join(', ')) + '">' +
          '<input class="rs-bank-in rs-agent-topics" type="text" placeholder="tematy do pominięcia, po przecinku" value="' +
            esc((a.banned_topics || []).join(', ')) + '">' +

          '<div class="rs-admin-sec">Limity</div>' +
          '<input class="rs-bank-in rs-agent-cooldown" type="number" min="0" max="600" value="' + (a.cooldown_seconds || 20) + '"> ' +
          '<small>sekund przerwy między odpowiedziami</small><br>' +
          '<input class="rs-bank-in rs-agent-limit" type="number" min="1" max="500" value="' + (a.daily_limit || 60) + '"> ' +
          '<small>odpowiedzi na dobę</small>' +

          '<div class="rs-admin-msg"></div>' +
          '<button class="rs-bank-save rs-agent-save">Zapisz ustawienia</button>';

        var promptBox = body.querySelector('.rs-agent-prompt');
        function note(txt, ok) {
          var m = body.querySelector('.rs-admin-msg');
          if (!m) return;
          m.className = 'rs-admin-msg' + (ok ? ' ok' : '');
          m.textContent = txt;
        }

        body.querySelector('.rs-agent-wzor').addEventListener('click', function () {
          promptBox.value = WZOR;
          note('Wzór wstawiony — możesz go zmienić i zapisać.', false);
        });

        function list(v) {
          return v.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
        }

        body.querySelector('.rs-agent-save').addEventListener('click', function (e) {
          var btn = e.target;
          if (body.querySelector('.rs-agent-on').checked && !on) { note('Włączanie jest obecnie niedostępne podczas prac bezpieczeństwa.', false); return; }
          btn.disabled = true;
          note('Zapisywanie…', false);
          var scope = body.querySelector('input[name="rs-agent-scope"]:checked');
          var patch = {
            enabled: body.querySelector('.rs-agent-on').checked,
            reply_all: !scope || scope.value === 'all',
            custom_prompt: promptBox.value.slice(0, 4000),
            edgy: body.querySelector('.rs-agent-edgy').checked,
            max_sentences: Math.max(1, Math.min(parseInt(body.querySelector('.rs-agent-len').value, 10) || 4, 10)),
            forbidden_words: list(body.querySelector('.rs-agent-words').value).slice(0, 60),
            banned_topics: list(body.querySelector('.rs-agent-topics').value).slice(0, 30),
            cooldown_seconds: parseInt(body.querySelector('.rs-agent-cooldown').value, 10) || 0,
            daily_limit: parseInt(body.querySelector('.rs-agent-limit').value, 10) || 60,
            display_name: a.display_name || 'Asystent Rises'
          };
          fetch(URL + '/rest/v1/rise_agents?user_id=eq.' + uid + '&select=user_id', {
            method: 'PATCH',
            headers: Object.assign({ Prefer: 'return=representation' }, H),
            body: JSON.stringify(patch)
          }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
            if (rows && rows.length) return { ok: true };
            return fetch(URL + '/rest/v1/rise_agents', {
              method: 'POST',
              headers: H,
              body: JSON.stringify(Object.assign({ user_id: uid }, patch))
            }).then(function (r) { return { ok: r.ok }; });
          }).then(function (res) {
            btn.disabled = false;
            note(res.ok ? 'Zapisane.' : 'Nie udało się zapisać. Spróbuj ponownie.', !!res.ok);
          }).catch(function () {
            btn.disabled = false;
            note('Nie udało się zapisać. Spróbuj ponownie.', false);
          });
        });
      })
      .catch(function () { body.innerHTML = FAILED; });
  };

  AdminPanel.prototype.renderBank = function (body) {
    body.innerHTML = '<div class="rs-admin-loading">Ładowanie…</div>';
    rpc('admin_payment_settings', {}).then(function (r) {
      body.innerHTML =
        '<p class="rs-admin-note"><b>Użytkownik nigdy nie zobaczy Twoich danych.</b> ' +
        'W aplikacji widzi tylko neutralny komunikat i — jeśli go ustawisz — link do płatności. ' +
        'Numer konta i odbiorca zostają tutaj, w polu poniżej, i są czytelne wyłącznie dla administratora.</p>' +
        '<div class="rs-admin-sec">Link do płatności (widoczny dla płacących)</div>' +
        '<input class="rs-bank-link" type="url" inputmode="url" placeholder="https://..." value="' +
        esc((r && r.link) || '') + '">' +
        '<div class="rs-admin-sec">Dane do przelewu — tylko dla Ciebie (nigdy nie trafiają do aplikacji)</div>' +
        '<textarea class="rs-bank-in" rows="5" placeholder="Odbiorca: ...&#10;Numer konta: PL 00 0000 0000 0000 0000 0000 0000&#10;Tytuł: kod RISES-XXXXXX">' +
        esc((r && r.bank) || '') + '</textarea>' +
        '<button class="rs-bank-save">Zapisz</button>' +
        '<div class="rs-admin-msg"></div>';
      var linkIn = body.querySelector('.rs-bank-link');
      var ta = body.querySelector('.rs-bank-in');
      var btn = body.querySelector('.rs-bank-save');
      var msg = body.querySelector('.rs-admin-msg');
      btn.addEventListener('click', function () {
        btn.disabled = true;
        msg.className = 'rs-admin-msg';
        msg.textContent = '';
        rpc('admin_set_payment_settings', { p_link: linkIn.value, p_bank: ta.value }).then(function (x) {
          btn.disabled = false;
          msg.className = 'rs-admin-msg ok';
          msg.textContent = (x && x.ok)
            ? (linkIn.value ? 'Zapisane. Płacący zobaczą przycisk do płatności.' : 'Zapisane. Płacący widzą tylko neutralny komunikat.')
            : 'Nie udało się zapisać.';
        }).catch(function (e) {
          btn.disabled = false;
          msg.textContent = 'Błąd: ' + e.message;
        });
      });
    }).catch(function (e) {
      body.innerHTML = '<p class="rs-admin-note">Błąd: ' + e.message + '</p>';
    });
  };

  /* ============================================================
     MONTAŻ
     ============================================================ */
  /* Strażnik: gdyby któraś metoda panelu nie została zdefiniowana, pokazujemy
     komunikat po polsku zamiast błędu technicznego. */
  ['render', 'check', 'loadTools', 'renderStats', 'renderAdsAdmin', 'renderOrders', 'renderBank', 'renderAgent']
    .forEach(function (m) {
      if (typeof AdminPanel.prototype[m] !== 'function') {
        AdminPanel.prototype[m] = function (body) {
          var t = (body && body.innerHTML !== undefined) ? body : this && this.tools;
          if (t) t.innerHTML = '<p class="rs-admin-note">Nie udało się otworzyć tej sekcji. Spróbuj ponownie.</p>';
        };
      }
    });

  /* ---------- strażnik czytelności (v2.62.0) ----------
     Ciemny interfejs → białe litery, jasny → czarne.
     Sprawdza kontrast tekstu z jego tłem i poprawia tylko to, co jest nieczytelne,
     więc nie psuje akcentów ani przycisków, które są prawidłowe. */
  (function readabilityGuard() {
    var lastRun = 0;

    function lum(c) {
      var m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!m) return null;
      var v = [+m[1], +m[2], +m[3]].map(function (x) {
        x /= 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    }
    function parse(c) {
      var m = c && c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) return null;
      return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
    }
    function gradOf(img) {
      if (!img || img === 'none' || img.indexOf('gradient') < 0) return null;
      var re = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/g, m, r = 0, gg = 0, b = 0, w = 0, amax = 0;
      while ((m = re.exec(img))) {
        var a = m[4] === undefined ? 1 : +m[4];
        r += +m[1] * a; gg += +m[2] * a; b += +m[3] * a; w += a; if (a > amax) amax = a;
      }
      if (!w) return null;
      return { r: r / w, g: gg / w, b: b / w, a: amax };
    }
    // tło z uwzględnieniem przezroczystości: składa warstwy od dołu
    function bgOf(e) {
      var stack = [], n = e;
      while (n && n.nodeType === 1) {
        var csn = getComputedStyle(n);
        /* rt-readability-fix: gradient tła też jest tłem (leży NAD kolorem tła) */
        var g = gradOf(csn.backgroundImage);
        if (g && g.a > 0) { stack.push(g); if (g.a >= 0.999) break; }
        var c = parse(csn.backgroundColor);
        if (c && c.a > 0) { stack.push(c); if (c.a >= 0.999) break; }
        n = n.parentElement;
      }
      var base = { r: 0, g: 0, b: 0 };
      for (var i = stack.length - 1; i >= 0; i--) {
        var l = stack[i];
        base = {
          r: base.r * (1 - l.a) + l.r * l.a,
          g: base.g * (1 - l.a) + l.g * l.a,
          b: base.b * (1 - l.a) + l.b * l.a
        };
      }
      return 'rgb(' + Math.round(base.r) + ',' + Math.round(base.g) + ',' + Math.round(base.b) + ')';
    }
    function ratio(a, b) {
      var L1 = lum(a), L2 = lum(b);
      if (L1 === null || L2 === null) return 99;
      return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    }

    function directText(e) {
      var out = '';
      for (var i = 0; i < e.childNodes.length; i++) {
        var n = e.childNodes[i];
        if (n.nodeType === 3) out += n.nodeValue;
      }
      return out.replace(/\s+/g, ' ').trim();
    }

    function fix() {
      var now = Date.now();
      if (now - lastRun < 400) return;
      lastRun = now;
      var root = document.querySelector('.phone-container');
      if (!root) return;
      var all = root.querySelectorAll('*');
      for (var i = 0; i < all.length; i++) {
        var e = all[i];
        if (e.closest('.rise-social-root') || e.closest('.rm-root')) continue;   // Wideo i Muzyka mają własne jasne karty
        var t = directText(e);
        if (t.length < 2 || !/[0-9a-ząćęłńóśźżA-ZĄĆĘŁŃÓŚŹŻ]{2}/.test(t)) continue;
        var cs = getComputedStyle(e);
        if (cs.visibility === 'hidden' || cs.opacity === '0' || cs.display === 'none') continue;
        if (e.getBoundingClientRect().width === 0) continue;
        var bg = bgOf(e);
        if (ratio(cs.color, bg) >= 3.4) continue;          // czytelne — nie ruszamy
        var kolor = lum(bg) > 0.5 ? '#14100a' : '#ffffff';
        e.style.setProperty('color', kolor, 'important');
        Array.prototype.forEach.call(e.querySelectorAll('svg'), function (sv) {
          sv.style.setProperty('color', kolor, 'important');
        });
      }
    }

    var t = null;
    function plan() { if (t) return; t = setTimeout(function () { t = null; fix(); }, 200); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', plan);
    else plan();
    document.addEventListener('click', plan, true);
    document.addEventListener('change', plan, true);
    try {
      new MutationObserver(plan).observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(fix, 2500);
    window.riseFixReadability = fix;
  })();

  window.RISE_SOCIAL = window.RISE_SOCIAL || {};
  /* v2.71.0: zakładka „Muzyka" ma własny moduł (rise-music.js), a przycisk
     w dolnym pasku wchodzi PRZED „Ustawieniami" — przenosimy go tam, gdzie
     użytkownik go widzi, także wtedy, gdy bundle nie zna nowej kotwicy. */
  (function () {
    function moveMusicTab() {
      var bar = document.querySelector('.tab-bar');
      if (!bar) return;
      var items = bar.querySelectorAll('.tab-item');
      var music = null, settings = null;
      for (var i = 0; i < items.length; i++) {
        var t = (items[i].textContent || '');
        if (/Muzyka/.test(t)) music = items[i];
        if (/Settings|Ustawienia/.test(t)) settings = items[i];
      }
      if (music && settings && music.nextElementSibling !== settings) {
        bar.insertBefore(music, settings);
      }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', moveMusicTab);
    else moveMusicTab();
    setInterval(moveMusicTab, 1500);
  })();

  /* ---------- nieodebrane połączenie zostaje w „Czatach” (v2.83) ----------
     Gdy dzwoniący się rozłączy, a rozmowa nie została odebrana, zapisujemy
     wpis w wiadomościach — rozmówca widzi „Nieodebrane połączenie”, a system
     pokazuje powiadomienie (RISE_MISSED_CALL). */
  window.RISE_CALL_MISSED = function (fromId, kind) {
    if (!fromId || !token()) return;
    var text = '📞 Nieodebrane połączenie' + (kind === 'video' ? ' wideo' : ' głosowe');
    fetch(SB + '/rest/v1/messages', {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ sender_id: myId(), receiver_id: fromId, text: text, type: 'call_missed' })
    }).catch(function () {});
    // Uwaga: powiadomienie pokazuje ODBIORCA (jego moduł powiadomień odczyta
    // wiadomość typu `call_missed`). Dzwoniący nie dostaje powiadomienia.
  };

  /* ---------- zaproszenie z linku (#live=…) albo kodu — v2.82 ---------- */
  function openInviteFromHash() {
    var m = /(?:^#|[?&])live=([0-9a-fA-F-]{8,})/.exec(location.hash || '');
    if (!m) return false;
    var id = m[1];
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    var tries = 0;
    (function go() {
      var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
      if (f && f.openLive) { f.openLive(id); return; }
      tries += 1;
      // widok Wideo montuje się dopiero po wejściu w zakładkę — klikamy ją sami,
      // a przy braku sesji czekamy, aż użytkownik się zaloguje (do ~60 s)
      // wchodzimy w zakładkę Wideo, żeby widok feedu się zamontował — a jeśli jeszcze
      // nie ma sesji (świeże wejście z linku), powtarzamy po zalogowaniu
      if (tries % 4 === 0) {
        try {
          var tab = Array.prototype.filter.call(document.querySelectorAll('.tab-bar .tab-item'),
            function (t) { return /Wideo/i.test(t.textContent); })[0];
          if (tab && !tab.classList.contains('active')) tab.click();
        } catch (e) {}
      }
      if (tries > 120) return;
      setTimeout(go, 500);
    })();
    return true;
  }
  window.addEventListener('hashchange', function () { openInviteFromHash(); });
  setTimeout(openInviteFromHash, 400);
  setTimeout(openInviteFromHash, 2500);

  /* pole „mam kod zaproszenia” w liście LIVE */
  Feed.prototype.joinByCode = function (code, msgEl) {
    var self = this;
    code = String(code || '').trim().toUpperCase();
    if (!/^[0-9A-F]{4,12}$/.test(code)) { if (msgEl) msgEl.textContent = 'Kod ma 8 znaków, np. A1B2C3D4.'; return; }
    if (msgEl) msgEl.textContent = 'Szukam transmisji…';
    findByCode(code, function (hit) {
      if (!hit) { if (msgEl) msgEl.textContent = 'Nie znalazłem transmisji o tym kodzie. Sprawdź, czy nadawca nadal nadaje.'; return; }
      self.root.querySelectorAll('.rs-live').forEach(function (x) { x.remove(); });
      self.openLive(hit.id);
    });
  };

  function openComposer() {
    var tries = 0;
    (function go() {
      var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
      if (f && f.openComposer) { f.openComposer(); return; }
      if (++tries > 20) return;
      setTimeout(go, 80);
    })();
  }
  /* ---------- arkusz „+” działa też poza zakładką Wideo (v2.83.0) ----------
     Dotąd arkusz montował się w korzeniu feedu; gdy Wideo nie było aktywne,
     element miał zerową wysokość i „+” wyglądał, jakby nic nie robił.
     Teraz: najpierw próbujemy feed (spójne style), a gdy go nie ma —
     budujemy ten sam arkusz bezpośrednio w <body> (position:fixed z CSS). */
  function openOrbPro() {
    if(!token()||!myId()){alert('Zaloguj się, aby korzystać z Mey Pro.');return;}
    try { if(!localStorage.getItem('rise-orbs-pro-pending-'+myId())) { if(window.RTAIBubble) window.RTAIBubble.open('Pytania są teraz obsługiwane przez własne API bez pobierania Orbs.'); else alert('Asystent AI jest niedostępny.'); return; } } catch(_) { alert('Nie można sprawdzić poprzedniej operacji Orbs.'); return; }
    if(document.querySelector('.rise-orb-pro'))return;
    var account=myId(),root=el('section','rise-orb-pro'),closed=false,busy=false,pending=null;
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Mey Pro za Orbs');
    root.innerHTML='<div class="op-head"><button class="op-close" type="button" aria-label="Zamknij">←</button><h2>Mey Pro za Orbs</h2></div><div class="op-body"><div class="op-card"><p>Jedno pytanie do modelu Pro kosztuje 1 Orb; administrator nie płaci. Jeśli model nie wygeneruje odpowiedzi lub nie uda się jej potwierdzić, Orb zostanie zwrócony. Po przerwaniu połączenia sprawdź wynik ponownie. To osobne pojedyncze pytanie, bez historii i narzędzi czatu.</p><p><b>Prywatność:</b> pytanie będzie wysłane do OpenRouter i NVIDIA. NVIDIA może zapisywać użycie i zabrania danych osobowych lub poufnych — nie wpisuj ich. Nie wysyłamy historii czatów ani notatnika. Odpowiedź można ponowić przez 15 minut. Jej usunięcie i zwrot mogą nastąpić z opóźnieniem; kopie zapasowe mogą przechować ją dłużej. Oczekujące pytanie jest tymczasowo zapisywane na tym urządzeniu.</p><p><a href="https://www.nvidia.com/en-us/about-nvidia/privacy-policy/" target="_blank" rel="noopener noreferrer">Prywatność NVIDIA</a> · <a href="https://assets.ngc.nvidia.com/products/api-catalog/legal/NVIDIA%20API%20Trial%20Terms%20of%20Service.pdf" target="_blank" rel="noopener noreferrer">Zasady NVIDIA</a></p><label for="rise-orb-prompt">Pytanie bez danych osobowych i poufnych</label><textarea id="rise-orb-prompt" maxlength="2000" rows="5"></textarea><label class="op-consent"><input type="checkbox"> Zgadzam się na wysłanie tego pytania do OpenRouter i NVIDIA, ich zasady oraz tymczasowe zapisanie odpowiedzi.</label><button class="op-run" type="button">Wyślij pytanie</button><p class="op-status" role="status" aria-live="polite"></p><div class="op-answer" aria-live="polite"></div></div></div>';
    if(!document.getElementById('rise-orb-pro-css')){var style=document.createElement('style');style.id='rise-orb-pro-css';style.textContent='.rise-orb-pro{position:fixed!important;inset:0!important;z-index:12010!important;background:#f4f5fa!important;color:#202b3b!important;display:flex!important;flex-direction:column!important;font:14px/1.5 system-ui,sans-serif!important}.rise-orb-pro *{box-sizing:border-box}.rise-orb-pro .op-head{display:flex;align-items:center;gap:12px;padding:max(14px,env(safe-area-inset-top)) 14px 12px;background:#fff;border-bottom:1px solid #e1e6ee}.rise-orb-pro h2{font-size:18px;margin:0}.rise-orb-pro button{font:inherit;cursor:pointer}.rise-orb-pro .op-close{border:0;background:#eef1f6;border-radius:12px;width:40px;height:40px;font-size:23px}.rise-orb-pro .op-body{overflow:auto;touch-action:pan-y;padding:16px 14px 100px}.rise-orb-pro .op-card{background:#fff;border:1px solid #e1e7ef;border-radius:16px;padding:16px;overflow-wrap:anywhere}.rise-orb-pro textarea{display:block;width:100%;margin:8px 0 12px;padding:10px;border:1px solid #cad5e2;border-radius:10px;font:inherit}.rise-orb-pro .op-consent{display:flex;gap:8px;align-items:flex-start}.rise-orb-pro .op-consent input{margin-top:4px}.rise-orb-pro .op-run{border:0;border-radius:10px;background:#263b55;color:#fff;padding:10px 14px;margin-top:12px;font-weight:700}.rise-orb-pro button:disabled{opacity:.55}.rise-orb-pro .op-answer{white-space:pre-wrap;background:#f3f5fa;border-radius:10px;padding:12px}.rise-orb-pro a{color:#335d9d}';document.head.appendChild(style);}
    document.body.appendChild(root);var box=root.querySelector('#rise-orb-prompt'),check=root.querySelector('.op-consent input'),run=root.querySelector('.op-run'),status=root.querySelector('.op-status'),answer=root.querySelector('.op-answer'),key='rise-orbs-pro-pending-'+account;
    try{var saved=localStorage.getItem(key);if(saved){var parsed=JSON.parse(saved);if(parsed&&typeof parsed.prompt==='string'&&typeof parsed.id==='string'){pending=parsed;box.value=parsed.prompt;box.readOnly=true;run.textContent='Sprawdź poprzednie pytanie';status.textContent='Odzyskiwanie wyniku poprzedniego pytania. Zaznacz zgodę i sprawdź je ponownie.';}}}catch(_){status.textContent='Nie można bezpiecznie sprawdzić oczekującego pytania.';run.disabled=true;}
    function close(){if(closed)return;closed=true;root.remove();unbindLayer(close);}root.querySelector('.op-close').addEventListener('click',close);pushLayer(close);
    function uid(){var b=new Uint8Array(16);crypto.getRandomValues(b);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;return Array.from(b).map(function(n,i){return ([4,6,8,10].indexOf(i)>=0?'-':'')+n.toString(16).padStart(2,'0');}).join('');}
    function clear(){localStorage.removeItem(key);pending=null;box.readOnly=false;run.textContent='Wyślij pytanie';}
    run.addEventListener('click',async function(){
      if(busy||closed)return;if(myId()!==account||!token()){status.textContent='Konto zmieniło się. Otwórz tę funkcję ponownie.';return;}
      if(!check.checked){status.textContent='Zaznacz zgodę, aby wysłać pytanie.';return;}var prompt=pending?pending.prompt:box.value.trim();if(!prompt||prompt.length>2000){status.textContent='Wpisz pytanie (maksymalnie 2000 znaków).';return;}
      if(!pending){try{pending={id:uid(),prompt:prompt};localStorage.setItem(key,JSON.stringify(pending));if(!localStorage.getItem(key))throw Error('storage');box.readOnly=true;}catch(_){pending=null;status.textContent='Nie można bezpiecznie zapisać stanu operacji na tym urządzeniu.';return;}}
      busy=true;run.disabled=true;answer.textContent='';status.textContent='Czekam na odpowiedź…';
      var controller=new AbortController(), timeoutId=setTimeout(function(){controller.abort();},65000);
      try{
        var res=await fetch(SB+'/functions/v1/mey-pro-orbs',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token(),'Content-Type':'application/json'},body:JSON.stringify({request_id:pending.id,prompt:pending.prompt,consent:'openrouter-nvidia-no-private-v1'}),signal:controller.signal});
        var data=await res.json();if(closed)return;if(myId()!==account||!token()){status.textContent='Konto zmieniło się. Sprawdź wynik po ponownym zalogowaniu.';return;}
        if(res.ok&&data&&typeof data.answer==='string'){
          answer.textContent=data.answer;status.textContent='Potwierdzam dostarczenie odpowiedzi…';
          var ackController=new AbortController(),ackTimer=setTimeout(function(){ackController.abort();},12000),ackResult;
          try{
            var ackRes=await fetch(SB+'/functions/v1/mey-pro-orbs',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token(),'Content-Type':'application/json'},body:JSON.stringify({action:'ack',request_id:pending.id}),signal:ackController.signal});
            ackResult=await ackRes.json();if(!ackRes.ok||!ackResult||ackResult.ok!==true||['completed','refunded'].indexOf(ackResult.status)<0)throw Error('ack');
          }finally{clearTimeout(ackTimer);}
          if(closed)return;if(myId()!==account||!token()){status.textContent='Konto zmieniło się. Otwórz tę funkcję ponownie.';return;}
          clear();status.textContent=ackResult.status==='refunded'?'Odpowiedź gotowa; nie pobrano Orbs.':(data.charged===0?'Odpowiedź gotowa. Administrator: ∞ Orbs.':'Odpowiedź gotowa. Saldo: '+Number(ackResult.balance).toLocaleString('pl-PL')+' Orbs.');
        }
        else if(data&&data.error==='insufficient_balance'){clear();status.textContent='Brakuje Orbs. Nic nie zostało pobrane.';}
        else if(data&&data.error==='rate_limited'){clear();status.textContent='Za dużo pytań. Odczekaj i spróbuj ponownie. Nic nie zostało pobrane.';}
        else if(res.status===401 || res.status===403 || res.status===404 || (data&&['not_configured','invalid_request','invalid_json','too_large','provider_consent_required','authentication_unavailable','method_not_allowed'].indexOf(data.error)>=0)){status.textContent='Usługa niedostępna lub wymaga zalogowania. Zachowano pytanie, aby później sprawdzić poprzedni wynik.';}
        else if(data&&data.error==='model_unavailable_or_expired'&&data.refunded===true){clear();status.textContent='Model jest niedostępny. Orb został zwrócony.';}
        else if(data&&data.error==='already_seen'&&data.status==='refunded'){clear();status.textContent='Poprzednia próba wygasła; Orb został zwrócony.';}
        else if(data&&data.error==='already_seen'&&data.status==='completed'){clear();status.textContent='Poprzednia odpowiedź wygasła. Sprawdź saldo portfela.';}
        else status.textContent='Wynik nie jest jeszcze pewny. Sprawdź ponownie to samo pytanie.';
      }catch(_){if(!closed)status.textContent='Brak potwierdzenia. Sprawdź później to samo pytanie — nie wysyłaj nowego.';}
      finally{clearTimeout(timeoutId);busy=false;if(!closed){run.disabled=false;if(pending)run.textContent='Sprawdź poprzednie pytanie';}}
    });
  }

  /* Wallet, history, and 30-day Premium redemption. */
  function openOrbsWallet() {
    if (!token() || !myId()) { alert('Zaloguj się, aby sprawdzić Orbs.'); return; }
    if (document.querySelector('.rise-orbs-wallet')) return;
    var originalUser = myId(), root = el('section','rise-orbs-wallet'), closed = false, busy = false, adminState = null;
    root.setAttribute('role','dialog'); root.setAttribute('aria-modal','true'); root.setAttribute('aria-label','Rises Orbs');
    root.innerHTML='<div class="orbs-head"><button type="button" class="orbs-close" aria-label="Zamknij">←</button><h2>Rises Orbs</h2></div><div class="orbs-body"><div class="orbs-card"><p class="orbs-label">Twoje saldo</p><strong class="orbs-balance" aria-live="polite">—</strong><p class="orbs-status" role="status">Sprawdzam saldo…</p><button class="orbs-refresh" type="button">Odśwież</button><p class="orbs-info">Saldo poniżej 100 Orbs jest uzupełniane do 100 raz dziennie. Dzień liczymy według czasu warszawskiego; automatyczne uzupełnienie może nastąpić z opóźnieniem.</p><p class="orbs-info">1 000 000 Orbs można wymienić na 30 dni Premium. Wymiana jest dostępna, gdy nie masz obecnie aktywnego Premium.</p><button type="button" class="orbs-redeem">Wymień na Premium</button><p class="orbs-redeem-status" role="status" aria-live="polite"></p><hr><button class="orbs-history" type="button">Pokaż historię Orbs</button><p class="orbs-history-status" role="status" aria-live="polite"></p><ul class="orbs-history-list"></ul><p class="orbs-info">Ostatnie 30 operacji: uzupełnienia, wymiany Premium i potwierdzone pytania Mey Pro.</p><p class="orbs-note"><b>W przygotowaniu:</b> połączenia mesh i nagrody za przekazywanie nie są jeszcze dostępne.</p></div></div>';
    if(!document.getElementById('rise-orbs-css')){var style=document.createElement('style');style.id='rise-orbs-css';style.textContent='.rise-orbs-wallet{position:fixed!important;inset:0!important;z-index:12010!important;background:#f4f5fa!important;color:#202b3b!important;display:flex!important;flex-direction:column!important;font:14px/1.5 system-ui,sans-serif!important}.rise-orbs-wallet *{box-sizing:border-box}.rise-orbs-wallet .orbs-head{display:flex;align-items:center;gap:12px;padding:max(14px,env(safe-area-inset-top)) 14px 12px;background:#fff;border-bottom:1px solid #e1e6ee}.rise-orbs-wallet h2{font-size:18px;margin:0}.rise-orbs-wallet button{font:inherit;cursor:pointer}.rise-orbs-wallet .orbs-close{border:0;background:#eef1f6;border-radius:12px;width:40px;height:40px;font-size:23px}.rise-orbs-wallet .orbs-body{overflow:auto;touch-action:pan-y;padding:16px 14px 100px}.rise-orbs-wallet .orbs-card{background:#fff;border:1px solid #e1e7ef;border-radius:16px;padding:18px;overflow-wrap:anywhere}.rise-orbs-wallet .orbs-label{margin:0;color:#536174}.rise-orbs-wallet .orbs-balance{display:block;font-size:32px;color:#6740ad}.rise-orbs-wallet .orbs-refresh,.rise-orbs-wallet .orbs-redeem,.rise-orbs-wallet .orbs-history{border:0;border-radius:10px;background:#263b55;color:#fff;padding:10px 14px;font-weight:700}.rise-orbs-wallet button:disabled{opacity:.55}.rise-orbs-wallet .orbs-info{color:#536174}.rise-orbs-wallet .orbs-note{padding:12px;border-radius:12px;background:#f2effa;color:#45375c}';document.head.appendChild(style);}
    document.body.appendChild(root);
    var status=root.querySelector('.orbs-status'),balance=root.querySelector('.orbs-balance'),refresh=root.querySelector('.orbs-refresh');
    function close(){if(closed)return;closed=true;root.remove();unbindLayer(close);}
    root.querySelector('.orbs-close').addEventListener('click',close);pushLayer(close);
    function load(){
      if(busy||closed)return; busy=true;adminState=null;refresh.disabled=true;status.textContent='Sprawdzam saldo…';balance.textContent='—';
      rpc('rises_orbs_wallet',{}).then(function(d){
        if(closed)return;
        if(myId()!==originalUser || !token()){status.textContent='Konto zmieniło się. Otwórz portfel ponownie.';return;}
        if(!d || !Number.isSafeInteger(d.balance) || d.balance<0)throw new Error('invalid balance');
        var ledgerBalance=d.balance;
        balance.textContent=ledgerBalance.toLocaleString('pl-PL')+' Orbs';status.textContent='Sprawdzam uprawnienia…';
        return rpc('is_admin_user',{}).then(function(isAdmin){
          if(closed || myId()!==originalUser || !token())return;
          if(typeof isAdmin!=='boolean')throw new Error('invalid admin response');
          adminState=isAdmin;
          if(isAdmin){balance.textContent='∞ Orbs';status.textContent='Konto administratora: Premium bez opłaty. Saldo ewidencyjne: '+ledgerBalance.toLocaleString('pl-PL')+' Orbs.';}
          else status.textContent='Saldo aktualne.';
        }).catch(function(){if(!closed && myId()===originalUser){adminState=null;status.textContent='Saldo aktualne; nie udało się potwierdzić uprawnień administratora.';}});
      }).catch(function(){if(!closed)status.textContent='Nie udało się pobrać salda. Sprawdź internet i zalogowanie, a potem spróbuj ponownie.';}).finally(function(){busy=false;if(!closed)refresh.disabled=false;});
    }
    var historyButton=root.querySelector('.orbs-history'), historyStatus=root.querySelector('.orbs-history-status'), historyList=root.querySelector('.orbs-history-list'),historyBusy=false;
    historyButton.addEventListener('click',function(){
      if(closed||historyBusy)return;
      if(myId()!==originalUser||!token()){historyList.textContent='';historyStatus.textContent='Konto zmieniło się. Otwórz portfel ponownie.';return;}
      historyBusy=true;historyButton.disabled=true;historyList.textContent='';historyStatus.textContent='Wczytuję historię…';
      rpc('rises_orbs_history_v2',{}).then(function(rows){
        if(closed)return;
        if(myId()!==originalUser||!token()){historyStatus.textContent='Konto zmieniło się. Otwórz portfel ponownie.';return;}
        if(!Array.isArray(rows)||rows.length>30)throw Error('invalid');
        if(!rows.length){historyStatus.textContent='Brak zapisanych operacji.';return;}
        rows.forEach(function(item){
          if(!item||['daily_refill','premium','pro'].indexOf(item.kind)<0||!Number.isSafeInteger(item.amount)||!Number.isFinite(new Date(item.occurred_at).getTime()))throw Error('invalid');
          var li=document.createElement('li'),desc=item.kind==='daily_refill'?'Dzienne uzupełnienie':item.kind==='pro'?'Mey Pro':'Premium';
          li.textContent=new Date(item.occurred_at).toLocaleString('pl-PL',{timeZone:'Europe/Warsaw'})+' — '+desc+': '+(item.amount>0?'+':'')+item.amount.toLocaleString('pl-PL')+' Orbs';historyList.appendChild(li);
        });
        historyStatus.textContent='Ostatnie operacje:';
      }).catch(function(){if(!closed){historyList.textContent='';historyStatus.textContent='Nie udało się wczytać historii. Spróbuj ponownie.';}})
        .finally(function(){historyBusy=false;if(!closed)historyButton.disabled=false;});
    });
    var redeem=root.querySelector('.orbs-redeem'),redeemStatus=root.querySelector('.orbs-redeem-status');
    function makeId(){
      var b=new Uint8Array(16);crypto.getRandomValues(b);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
      return Array.from(b).map(function(n,i){return ([4,6,8,10].indexOf(i)>=0?'-':'')+n.toString(16).padStart(2,'0');}).join('');
    }
    redeem.addEventListener('click',function(){
      if(busy||closed)return;
      if(myId()!==originalUser||!token()){redeemStatus.textContent='Konto zmieniło się. Otwórz portfel ponownie.';return;}
      var key='rise-orbs-premium-request-'+originalUser, id;
      try { id=localStorage.getItem(key); }catch(_){redeemStatus.textContent='Nie można bezpiecznie zapisać identyfikatora operacji.';return;}
      if(!confirm(id?'Sprawdzić wynik poprzedniej wymiany?':adminState===true?'Aktywować 30 dni Premium bez pobierania Orbs? Jeśli masz już aktywne Premium, wymiana nie zostanie wykonana.':'Wymienić 1 000 000 Orbs na 30 dni Premium? Jeśli masz już aktywne Premium, wymiana nie zostanie wykonana.'))return;
      try { if(!id){id=makeId();localStorage.setItem(key,id);if(localStorage.getItem(key)!==id)throw new Error('storage');} }
      catch(_){redeemStatus.textContent='Nie można bezpiecznie rozpocząć wymiany na tym urządzeniu.';return;}
      busy=true;refresh.disabled=true;redeem.disabled=true;redeemStatus.textContent='Sprawdzam wymianę…';
      rpc('rises_orbs_redeem_premium',{p_request_id:id}).then(function(d){
        if(closed)return;
        if(myId()!==originalUser||!token()){redeemStatus.textContent='Konto zmieniło się. Otwórz portfel ponownie, aby sprawdzić wynik.';return;}
        if(!d||typeof d.ok!=='boolean')throw new Error('invalid');
        if(d.ok && (!Number.isSafeInteger(d.balance)||!d.expires_at||!Number.isFinite(new Date(d.expires_at).getTime())))throw new Error('invalid');
        if(d.ok || d.error==='insufficient_balance' || d.error==='premium_already_active')localStorage.removeItem(key);
        if(d.ok){balance.textContent=adminState===true?'∞ Orbs':d.balance.toLocaleString('pl-PL')+' Orbs';status.textContent=adminState===true?'Konto administratora: Premium bez opłaty. Saldo ewidencyjne: '+d.balance.toLocaleString('pl-PL')+' Orbs.':'Saldo po wymianie.';redeemStatus.textContent='Premium aktywne do '+new Date(d.expires_at).toLocaleString('pl-PL')+'. Uruchom Rises ponownie, aby odświeżyć dostęp.';}
        else if(d.error==='insufficient_balance')redeemStatus.textContent='Potrzebujesz 1 000 000 Orbs. Nic nie zostało pobrane.';
        else if(d.error==='premium_already_active')redeemStatus.textContent='Masz już aktywne Premium. Spróbuj po jego zakończeniu. Nic nie zostało pobrane.';
        else redeemStatus.textContent='Nie udało się potwierdzić wyniku. Spróbuj ponownie, aby sprawdzić tę samą operację.';
      }).catch(function(){if(!closed)redeemStatus.textContent='Nie udało się potwierdzić wyniku. Spróbuj ponownie, aby sprawdzić tę samą operację.';})
        .finally(function(){busy=false;if(!closed){refresh.disabled=false;redeem.disabled=false;}});
    });
    refresh.addEventListener('click',load);load();
  }

  /* Pomysłownik AI: public topics only; no chats, history, camera, or media. */
  function openIdeasAI() {
    if (!token() || !myId()) { alert('Zaloguj się, aby korzystać z Pomysłownika AI.'); return; }
    if (document.querySelector('.rise-ideas')) return;
    var root=el('section','rise-ideas');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Pomysłownik AI');
    root.innerHTML='<div class="ideas-head"><button class="ideas-close" type="button" aria-label="Zamknij">←</button><h2>✨ Pomysłownik AI</h2></div><div class="ideas-body"><div class="ideas-card"><h3>Trzy pomysły na publikację</h3><p>Podaj ogólny temat, a AI zaproponuje pomysły i pierwsze zdania. Możesz wybrać pomysł do wpisu — nic nie opublikuje się automatycznie.</p><label>O czym chcesz tworzyć?<textarea class="ideas-topic" maxlength="300" rows="3" placeholder="Np. kreatywne pomysły na kartonowe miasto"></textarea></label><label>Format<select class="ideas-format"><option value="any">Dowolny</option><option value="video">Film</option><option value="photo">Zdjęcie</option><option value="text">Wpis tekstowy</option></select></label><div class="ideas-privacy"><b>Prywatność i koszt</b><p>Wpisany temat i format zostaną wysłane do dostawcy wybranego w API AI · RT ID, a bez konfiguracji do dotychczasowego dostawcy OpenRouter/NVIDIA. Mogą obowiązywać opłaty i zasady dostawcy. Nie wpisuj treści rozmów ani danych innych osób bez zgody.</p></div><label class="ideas-consent-row"><input class="ideas-consent" type="checkbox"> Zgadzam się na wysłanie tematu do wybranego dostawcy API.</label><div class="ideas-actions"><button class="ideas-run" type="button">Wymyśl pomysły</button><button class="ideas-cancel" type="button" hidden>Anuluj</button></div><div class="ideas-status" role="status" aria-live="polite"></div><div class="ideas-results"></div></div></div>';
    if(!document.getElementById('rise-ideas-css')){var style=document.createElement('style');style.id='rise-ideas-css';style.textContent='.rise-ideas{position:fixed!important;inset:0!important;z-index:12010!important;background:#f5f6fa!important;color:#202b3b!important;display:flex!important;flex-direction:column!important;font:14px/1.5 system-ui,sans-serif!important;touch-action:pan-y}.rise-ideas *{box-sizing:border-box}.rise-ideas .ideas-head{flex:none;display:flex;align-items:center;gap:12px;background:#fff;border-bottom:1px solid #e1e6ee;padding:max(14px,env(safe-area-inset-top)) 14px 12px}.rise-ideas h2{font-size:18px;margin:0}.rise-ideas h3{margin:0;font-size:19px}.rise-ideas button{font:inherit;cursor:pointer}.rise-ideas .ideas-close{border:0;background:#eef1f6;border-radius:12px;width:40px;height:40px;font-size:23px}.rise-ideas .ideas-body{overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:16px 14px 100px}.rise-ideas .ideas-card,.rise-ideas .idea-item{background:#fff;border:1px solid #e1e7ef;border-radius:16px;padding:15px;overflow-wrap:anywhere}.rise-ideas label{display:block;margin:14px 0;font-weight:650}.rise-ideas textarea,.rise-ideas select{display:block;width:100%;margin-top:7px;padding:10px;border:1px solid #cbd5e1;border-radius:10px;background:#fff;color:#202b3b;font:inherit}.rise-ideas .ideas-consent-row{display:flex;align-items:flex-start;gap:8px;font-weight:500}.rise-ideas .ideas-consent{margin:4px 0 0}.rise-ideas p{color:#536174}.rise-ideas .ideas-privacy{background:#f0f4fb;border-radius:12px;padding:12px;font-size:12px}.rise-ideas .ideas-privacy p{margin:6px 0}.rise-ideas .ideas-actions{display:flex;gap:8px}.rise-ideas .ideas-actions button,.rise-ideas .idea-use{padding:10px 14px;border:0;border-radius:10px;background:#253b57;color:white;font-weight:700}.rise-ideas button:disabled{opacity:.6}.rise-ideas .ideas-status{padding:8px 0;color:#536174}.rise-ideas .idea-item{margin:12px 0;background:#f9fbfe}.rise-ideas .idea-item h4{font-size:16px;margin:0 0 6px}.rise-ideas .idea-item p{white-space:pre-wrap;margin:7px 0}.rise-ideas .idea-opening{border-left:3px solid #d4a93e;padding-left:9px}.rise-ideas .idea-use{background:#e9eef7;color:#24344c}.rise-ideas a{color:#335d9d}';document.head.appendChild(style);}
    document.body.appendChild(root);
    var body=root.querySelector('.ideas-body'), topic=root.querySelector('.ideas-topic'),format=root.querySelector('.ideas-format'), consent=root.querySelector('.ideas-consent'),run=root.querySelector('.ideas-run'),cancel=root.querySelector('.ideas-cancel'),status=root.querySelector('.ideas-status'),results=root.querySelector('.ideas-results'),ctl=null,closed=false,gesture=false,sy=0,st=0;
    function start(e){if(e.touches.length!==1||!body.contains(e.target)||(e.target.closest&&e.target.closest('textarea,input,select')))return;gesture=true;sy=e.touches[0].clientY;st=body.scrollTop;}
    function move(e){if(!gesture||e.touches.length!==1)return;var dy=sy-e.touches[0].clientY;if(Math.abs(dy)<5)return;body.scrollTop=st+dy;if(e.cancelable)e.preventDefault();e.stopPropagation();}
    function end(){gesture=false;}
    window.addEventListener('touchstart',start,{passive:true,capture:true});window.addEventListener('touchmove',move,{passive:false,capture:true});window.addEventListener('touchend',end,{passive:true,capture:true});window.addEventListener('touchcancel',end,{passive:true,capture:true});
    function close(){if(closed)return;closed=true;if(ctl)ctl.abort();window.removeEventListener('touchstart',start,true);window.removeEventListener('touchmove',move,true);window.removeEventListener('touchend',end,true);window.removeEventListener('touchcancel',end,true);root.remove();unbindLayer(close);}
    root.querySelector('.ideas-close').addEventListener('click',close);pushLayer(close);
    cancel.addEventListener('click',function(){if(ctl)ctl.abort();});
    function clearResult(){results.textContent='';status.textContent='';}
    topic.addEventListener('input',clearResult);format.addEventListener('change',clearResult);
    run.addEventListener('click',async function(){
      if(ctl)return;
      var subject=topic.value.trim();if(subject.length<2){status.textContent='Wpisz temat (co najmniej 2 znaki).';return;}
      if(!consent.checked){status.textContent='Najpierw wyraź zgodę na przesłanie tematu.';return;}
      if(!token()){status.textContent='Sesja wygasła. Zaloguj się ponownie.';return;}
      clearResult();ctl=new AbortController();var current=ctl;run.disabled=true;topic.disabled=true;format.disabled=true;cancel.hidden=false;status.textContent='Szukam pomysłów…';
      try{
        var response=await fetch(SB+'/functions/v1/creator-ideas',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token(),'Content-Type':'application/json'},body:JSON.stringify({topic:subject,format:format.value,consent:true,consent_provider:'openrouter-nvidia-v2'}),signal:current.signal});
        var data={};try{data=await response.json();}catch(_){}
        if(!response.ok){if(response.status===429)throw new Error('Dzienny limit AI został wyczerpany. Spróbuj później.');if(response.status===401)throw new Error('Sesja wygasła. Zaloguj się ponownie.');throw new Error('Wybrany dostawca API jest niedostępny. Spróbuj później.');}
        if(!data||!Array.isArray(data.ideas)||data.ideas.length!==3)throw new Error('Nie udało się odczytać pomysłów. Spróbuj ponownie.');
        if(closed||current.signal.aborted)return;
        data.ideas.forEach(function(idea){
          if(!idea||typeof idea.title!=='string'||typeof idea.concept!=='string'||typeof idea.opening!=='string')return;
          var item=el('article','idea-item'),heading=el('h4'),concept=el('p'),opening=el('p','idea-opening'),use=el('button','idea-use');
          heading.textContent=idea.title;concept.textContent=idea.concept;opening.textContent='Początek: '+idea.opening;use.type='button';use.textContent='Wstaw do nowego wpisu';
          use.addEventListener('click',function(){var text=[idea.title,idea.opening,idea.concept].filter(Boolean).join('\n\n').slice(0,500);close();openCreatorStandalone('post');var sh=document.querySelector('.rise-creator-standalone .rs-creator-composer');if(!sh)return;sh.querySelector('[data-t="text"]').click();var box=sh.querySelector('.rs-caption-in');box.value=text;box.dispatchEvent(new Event('input',{bubbles:true}));});
          item.appendChild(heading);item.appendChild(concept);item.appendChild(opening);item.appendChild(use);results.appendChild(item);
        });
        if(results.children.length!==3)throw new Error('Nie udało się odczytać pomysłów. Spróbuj ponownie.');
        status.textContent='Gotowe! Sprawdź pomysły przed użyciem — AI może się mylić.';
      }catch(e){if(!closed){results.textContent='';status.textContent=current.signal.aborted?'Anulowano.':(e.message||'Nie udało się przygotować pomysłów.');}}
      finally{if(ctl===current)ctl=null;if(!closed){run.disabled=false;topic.disabled=false;format.disabled=false;cancel.hidden=true;}}
    });
  }

  /* Creator and the post composer can live above the current screen without
     navigating to the Video feed (or starting its autoplay). */
  function openCreatorStandalone(kind) {
    if (!token() || !myId()) { alert('Zaloguj się, aby otworzyć Creator Studio.'); return; }
    if (document.querySelector('.rise-creator-standalone')) return;
    var host = el('div', 'rise-social-root rise-creator-standalone');
    host.style.cssText = 'position:fixed;inset:0;z-index:12000;overflow:hidden;';
    document.body.appendChild(host);
    var stand = Object.create(Feed.prototype);
    stand.root = host; stand.wrap = el('div', 'rise-creator-empty-feed'); stand.sheet = null;
    // A change marks the real feed stale, but must not start a background video.
    stand.load = function () { window.__riseFeedNeedsRefresh = true; return Promise.resolve(); };
    var watch = new MutationObserver(function () {
      if (!host.querySelector('.rs-creator,.rs-sheet')) { watch.disconnect(); host.remove(); }
    });
    watch.observe(host, {childList:true,subtree:false});
    if (kind === 'creator') stand.openCreator(); else stand.openPostSheet();
    if (!host.querySelector('.rs-creator,.rs-sheet')) {watch.disconnect();host.remove();}
  }

  function composerInto(parent, opts) {
    opts = opts || {};
    var sh = document.createElement('div');
    sh.className = 'rs-sheet';
    sh.innerHTML =
      '<div class="rs-sheet-box">' +
        '<div class="rs-sheet-head"><b>Co publikujesz?</b><button class="rs-x" data-a="close">✕</button></div>' +
        '<div class="rs-plus-menu">' +
          '<button class="rs-plus-opt" data-new="post"><span>🎬</span><b>Film, zdjęcie lub wpis</b><small>Dodaj do zakładki Wideo</small></button>' +
          '<button class="rs-plus-opt" data-new="ideas"><span>✨</span><b>Pomysłownik AI</b><small>Trzy pomysły na publikację</small></button>' +
          '<button class="rs-plus-opt" data-new="orbpro"><span>🧠</span><b>Mey Pro za Orbs</b><small>Pojedyncze pytanie do modelu Pro</small></button>' +
          '<button class="rs-plus-opt" data-new="away"><span>🌙</span><b>Tryb nieobecności</b><small>Stała odpowiedź w prywatnych wiadomościach</small></button>' +
          '<button class="rs-plus-opt live" data-new="live"><span>🔴</span><b>Rozpocznij LIVE</b><small>Transmisja na żywo z czatem</small></button>' +
          '<button class="rs-plus-opt me" data-new="profile"><span>👤</span><b>Mój profil</b><small>Twoje filmy, obserwujący, reklamy</small></button>' +
          '<button class="rs-plus-opt" data-new="creator"><span>🎞️</span><b>Creator Studio</b><small>Zarządzaj swoimi publikacjami</small></button>' +
        '</div>' +
      '</div>';
    parent.appendChild(sh);
    var detachPlus=enablePlusSheetTouch(sh);
    var close = function () { detachPlus();if (sh.parentNode) sh.remove(); if (opts.onClose) opts.onClose(); };
    sh.querySelector('[data-a="close"]').addEventListener('click', close);
    sh.addEventListener('click', function (e) { if (e.target === sh) close(); });
    Array.prototype.forEach.call(sh.querySelectorAll('[data-new]'), function (b) {
      b.addEventListener('click', function () {
        var kind = b.getAttribute('data-new');
        close();
        if (kind === 'ideas') { openIdeasAI(); return; }
        if (kind === 'orbpro') { openOrbPro(); return; }
        // akcję wykonujemy dopiero PO wyborze — wtedy wolno wejść w zakładkę Wideo
        var act = function () {
          var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
          if (!f) { alert('Otwórz zakładkę Wideo, żeby dodać treść.'); return; }
          if (kind === 'live') f.openLive();
          else if (kind === 'profile') f.openProfile(myId());
          else if (kind === 'creator') f.openCreator();
          else if (kind === 'away') f.openAway();
          else f.openPostSheet();
        };
        var currentFeed = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
        if (currentFeed && currentFeed.root && currentFeed.root.isConnected && currentFeed.root.getBoundingClientRect().height > 100) { act(); return; }
        if (kind === 'creator' || kind === 'post') { openCreatorStandalone(kind); return; }
        try {
          var tab = Array.prototype.filter.call(document.querySelectorAll('.tab-bar .tab-item'),
            function (t) { return /Wideo/i.test(t.textContent); })[0];
          if (tab) tab.click();
        } catch (e) {}
        setTimeout(act, 600);
      });
    });
    return sh;
  }

  function openComposer() {
    var tries = 0;
    (function go() {
      var f = window.RISE_SOCIAL && window.RISE_SOCIAL._feed;
      if (f && f.openComposer && f.root && f.root.isConnected &&
          f.root.getBoundingClientRect().height > 100) { f.openComposer(); return; }
      if (++tries <= 6) { setTimeout(go, 60); return; }
      // brak zamontowanego feedu (np. jesteśmy na Czatach) — arkusz w <body>
      if (!document.querySelector('body > .rs-sheet') && !document.querySelector('.rs-sheet')) {
        composerInto(document.body, {});
      }
    })();
  }

  /* Rises 3: zarządzanie grupą. Uprawnienia egzekwuje baza, nie interfejs. */
  function openGroupManager(groupId) {
    if (document.querySelector('.rs-community-modal')) return;
    var overlay = el('div', 'rs-community-modal');
    overlay.innerHTML = '<section class="rs-community-dialog" role="dialog" aria-modal="true" aria-labelledby="rs-community-title">' +
      '<header class="rs-community-header"><div><span class="rs-community-eyebrow">SPOŁECZNOŚĆ</span><h2 id="rs-community-title">Grupa</h2></div><button class="rs-community-close" type="button" aria-label="Zamknij">✕</button></header>' +
      '<div class="rs-community-body" aria-live="polite"><p>Ładowanie…</p></div></section>';
    document.body.appendChild(overlay);
    var body = overlay.querySelector('.rs-community-body');
    var close = function () { document.removeEventListener('keydown', key); overlay.remove(); };
    var key = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    overlay.querySelector('.rs-community-close').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    function load() {
      body.innerHTML = '<p class="rs-community-note">Ładowanie…</p>';
      rpc('rises_group_info', {p_group:groupId}).then(function (info) {
        if (!overlay.isConnected) return;
        overlay.querySelector('#rs-community-title').textContent = info.name || 'Grupa';
        body.textContent = '';
        var subtitle = el('p', 'rs-community-note'); subtitle.textContent = info.description || 'Prywatna grupa — lista widoczna dla członków.'; body.appendChild(subtitle);
        var heading = el('h3', 'rs-community-label'); heading.textContent = 'Członkowie · ' + info.members.length; body.appendChild(heading);
        var list = el('div','rs-community-list'); body.appendChild(list);
        info.members.forEach(function (m) {
          var row = el('div','rs-community-person');
          var avatar = el('span','rs-community-avatar'); avatar.textContent = (m.name || '?').slice(0,1).toUpperCase(); row.appendChild(avatar);
          var text = el('div','rs-community-person-name'); text.textContent=m.name; if(m.owner){var tag=el('small','','Twórca'); text.appendChild(tag);} row.appendChild(text);
          if (info.is_owner && !m.owner) {
            var remove=el('button','rs-community-remove','Usuń'); remove.type='button'; remove.setAttribute('aria-label','Usuń z grupy: '+m.name);
            remove.addEventListener('click',function(){if(!confirm('Usunąć tę osobę z grupy?'))return;remove.disabled=true;rpc('rises_group_remove',{p_group:groupId,p_user:m.id}).then(load).catch(function(e){remove.disabled=false;alert(safeMsg(e,'Nie udało się usunąć osoby.'));});}); row.appendChild(remove);
          }
          list.appendChild(row);
        });
        if (info.is_owner) {
          var form=el('form','rs-community-add'); form.innerHTML='<label for="rs-community-username">Dodaj osobę po nazwie użytkownika</label><div><input id="rs-community-username" autocomplete="off" maxlength="80" placeholder="Nazwa użytkownika" required><button type="submit">Dodaj</button></div><p class="rs-community-feedback" role="status"></p>';
          form.addEventListener('submit',function(e){e.preventDefault();var input=form.querySelector('input'), btn=form.querySelector('button'), msg=form.querySelector('.rs-community-feedback'), name=input.value.trim(); if(!name)return;btn.disabled=true;msg.textContent='Dodawanie…';rpc('rises_group_add',{p_group:groupId,p_username:name}).then(load).catch(function(err){btn.disabled=false;msg.textContent=safeMsg(err,'Nie udało się dodać osoby.');});});
          body.appendChild(form);
        }
      }).catch(function (e) { if(overlay.isConnected) { body.textContent='';var m=el('p','rs-community-note');m.textContent=safeMsg(e,'Nie udało się wczytać grupy.');body.appendChild(m); } });
    }
    overlay.querySelector('.rs-community-close').focus(); load();
  }

  window.RISE_SOCIAL = {
    _feed: window.RISE_SOCIAL._feed || null,
    version: '1.1.0',
    mount: function (node) {
      if (!node) return;
      if (node.getAttribute('data-mount')) return;
      node.setAttribute('data-mount', 'feed');
      try { new Feed(node); } catch (e) { node.textContent = 'Błąd modułu: ' + e.message; }
    },
    mountAdmin: function (node) {
      if (!node) return;
      if (node.getAttribute('data-mount')) return;
      node.setAttribute('data-mount', 'admin');
      try { new AdminPanel(node); } catch (e) { node.textContent = 'Błąd modułu: ' + e.message; }
    },
    openGroupManager: openGroupManager,
    openOrbsWallet: openOrbsWallet,
    openIdeasAI: openIdeasAI,
    openCreatorAI: function(){openCreatorStandalone('post');},
    session: session,
    myEmail: myEmail,
    openComposer: openComposer
  };

  /* ---------- bezpieczeństwo logowania (v2.66.0) ----------
     Usuwamy z ekranu tryb „Kod jednorazowy" (logowanie samym kodem bez hasła)
     i dopisujemy ostrzeżenie w miejscu hasła. Serwer i tak odrzuca ten tryb
     (funkcja login-code v3), ale klient nie ma go już nawet proponować. */
  (function loginHardening() {
    var HINT = 'Kod przychodzi e-mailem — zawsze razem z hasłem.';
    var warned = false;

    function scrub() {
      if (!document.querySelector('.auth-screen')) return;
      var btns = document.querySelectorAll('.auth-form button');
      Array.prototype.forEach.call(btns, function (b) {
        var t = (b.textContent || '').toLowerCase();
        if (t.indexOf('kod jednorazowy') !== -1) {
          b.style.display = 'none';
          b.setAttribute('aria-hidden', 'true');
        }
        if (t.indexOf('wyślij kod 2fa') !== -1) {
          if (b.textContent !== 'WYŚLIJ KOD (2FA)') b.textContent = 'WYŚLIJ KOD (2FA)';
        }
      });
      if (!warned) {
        var pass = document.querySelector('.auth-form input[type="password"]');
        if (pass && pass.parentNode) {
          var note = document.createElement('div');
          note.className = 'rs-auth-hint';
          note.textContent = HINT;
          note.style.cssText = 'font-size:.72rem;line-height:1.35;margin:-6px 0 8px;opacity:.75;';
          pass.parentNode.insertAdjacentElement('afterend', note);
          warned = true;
        }
      }
    }

    var t = null;
    function schedule() {
      if (t) return;
      t = setTimeout(function () { t = null; try { scrub(); } catch (e) {} }, 120);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', schedule);
    } else {
      schedule();
    }
    try {
      var mo = new MutationObserver(function () { if (document.querySelector('.auth-screen')) schedule(); });
      mo.observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(scrub, 2000);
  })();

})();
