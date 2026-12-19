const fs = require('node:fs')
const path = require('node:path')
const lzma = require('lzma1')
const SmartBuffer = require('smart-buffer').SmartBuffer
const process = require('node:process')


const INPUT_PATH_PREFIX = 'input/'
const OUTPUT_PATH_PREFIX = 'output/'

const FILES_TO_REPLACE = ['link_minijson-obfuscated.dll']

async function recurseNodes(folderPath, arr) {
    for (let file of await fs.promises.readdir(folderPath, {
        withFileTypes: true,
        recursive: true
    })) {
        console.log(file)
    }
}

/*
async function repack(folder, filename, webPlayerVersion, engineVersion) {
    const file = new SmartBuffer()
    file.writeStringNT("UnityWeb")

    let seek = file.writeOffset

    file.writeUInt32BE(3)
    file.writeStringNT(webPlayerVersion)
    file.writeStringNT(engineVersion)
    const fileSizeSeek = file.writeOffset
    file.writeUInt32BE(0) // blank here
    const headerSizeSeek = file.writeOffset
    file.writeUInt32BE(0) // blank here
    file.readUInt32BE(1) // unknown but its a 1 here
    file.writeUInt32BE(2) // just put in one scene i guess bro
    file.writeUInt32BE(1)
    file.writeUInt32BE(1)
    const compressedSectionSizeSeek = file.writeOffset
    file.writeUInt32BE(0)
    file.writeUInt32BE(0)
    const fileSizeSeek2 = file.writeOffset
    file.writeUInt32BE(0)
    const blockInfoSizeSeek = file.writeOffset
    file.writeUInt32BE(0)

    console.log('header size', file.length - (("UnityWeb").length+webPlayerVersion.length+engineVersion.length+3))
    seek = file.writeOffset
    file.writeOffset = headerSizeSeek
    file.writeUInt32BE(file.length - (("UnityWeb").length+webPlayerVersion.length+engineVersion.length+3))
    file.writeOffset = seek

    file.writeUInt8(0)

    const nodes = []
    let nodesLength = 4;
    let totalSize = 0;
    process.chdir(folder)
        for (let file of await fs.promises.readdir('.', {
        withFileTypes: true,
        recursive: true
    })) {
        if (file.isDirectory()) continue;
        let node = {

        }
        if (file.parentPath == ".") {
            node.filename = file.name
        } else {
            node.filename = path.join(file.parentPath, file.name)
            console.log(node.filename)
        }
        nodesLength += node.filename.length + 1 + 8
        node.buffer = await fs.promises.readFile(path.join(file.parentPath, file.name))
        nodes.push(node)
        totalSize += node.buffer.byteLength
    }
    process.chdir('..')
    // console.log(nodes)
    console.log('nodes section length:', nodesLength)
    seek = file.writeOffset
    file.writeOffset = blockInfoSizeSeek
    file.writeUInt32BE(nodesLength)
    file.writeOffset = seek


    // write compressed segment
    let currentOffset = nodesLength
    // compressedSegment.writeUInt32BE(nodes.length)
    for (let node of nodes) {
        // compressedSegment.writeStringNT(node.filename)
        // compressedSegment.writeUInt32BE(currentOffset)
        // compressedSegment.writeUInt32BE(node.buffer.byteLength)

        // write file
        // compressedSegment.insertBuffer(node.buffer, currentOffset)
        currentOffset += node.buffer.byteLength
    }
    const compressedSegment = SmartBuffer.fromBuffer(Buffer.alloc(currentOffset + totalSize))
    compressedSegment.writeOffset = 0

    currentOffset = nodesLength
    compressedSegment.writeUInt32BE(nodes.length)
    for (let node of nodes) {
        compressedSegment.writeStringNT(node.filename)
        compressedSegment.writeUInt32BE(currentOffset)
        compressedSegment.writeUInt32BE(node.buffer.byteLength)

        // write file
        let seek2 = compressedSegment.writeOffset
        // console.log(currentOffset, compressedSegment.length)
        compressedSegment.writeOffset = currentOffset
        compressedSegment.writeBuffer(node.buffer)
        compressedSegment.writeOffset = seek2
        currentOffset += node.buffer.byteLength
    }

    compressedSegment.writeUInt8(0)

    console.log('compressing...')
    const recompressedSegment = Buffer.from(lzma.compress(compressedSegment.toBuffer(), 1))
    console.log('compressed!')
    seek = file.writeOffset
    file.writeOffset = fileSizeSeek
    file.writeUInt32BE(file.length + recompressedSegment.byteLength)
    file.writeOffset = fileSizeSeek2
    file.writeUInt32BE(file.length + recompressedSegment.byteLength)
    file.writeOffset = compressedSectionSizeSeek
    file.writeUInt32BE(recompressedSegment.byteLength)
    file.writeUInt32BE(compressedSectionSizeSeek.byteLength)
    file.writeOffset = seek
    file.writeBuffer(recompressedSegment)
    await fs.promises.writeFile(filename, file.toBuffer())
}
*/

async function unpack(filename, patchFileName=null) {
    const file = SmartBuffer.fromBuffer(await fs.promises.readFile(filename))
    console.log('file length', file.length)
    const unityWebString = file.readStringNT();
    console.log('unity web string', unityWebString)
    if (unityWebString!="UnityWeb") {
        console.error("UnityWeb string didn't match!")
        process.exit(1);
    }
    const buildVersion = file.readUInt32BE();
    console.log('build version', buildVersion)
    const webPlayerVersion = file.readStringNT();
    console.log('webplayer version', webPlayerVersion)
    const unityEngineVersion = file.readStringNT();
    console.log('engine version', unityEngineVersion)
    const minStreamedBytes = file.readUInt32BE();
    console.log('minStreamedBytes', minStreamedBytes)
    const headerSize = file.readUInt32BE()
    console.log('header size', headerSize)
    console.log('unknown', file.readUInt32BE())
    const sceneCount = file.readUInt32BE()
    const scenes = []
    let lastSceneCountSeek = 0;
    for (let i = 0; i < sceneCount;i++) {
        lastSceneCountSeek = file.readOffset;
        let compressedSize = file.readUInt32BE()
        let uncompressedSize = file.readUInt32BE()
        scenes.push({compressedSize, uncompressedSize})
        console.log('level size (c,u) for level', i, 'is', compressedSize, uncompressedSize)
    }

    const fileSizeSeek = file.readOffset
    const completeFileSize = file.readUInt32BE()
    console.log('completeFileSize', completeFileSize)
    const uncompressedBlocksInfoSize = file.readUInt32BE()
    console.log('uncompressedBlocksInfoSize', uncompressedBlocksInfoSize)
    // const repeatCompressedBodySize = file.readUInt32BE()
    // console.log('repeatCompressed bodysize', repeatCompressedBodySize)
    // const contentHeaderSize = file.readUInt32BE()
    // console.log('contentHeader size', contentHeaderSize)
    file.readUInt8(); // consume null byte

    const compressedBufferSeek = file.readOffset
    const compressedBuffer = file.readBuffer(scenes.pop().compressedSize);
    // console.log(compressedBuffer)
    console.log('decompressing...')
    let decompressedBytes = lzma.decompress(compressedBuffer)
    let decompressedFile = SmartBuffer.fromBuffer(Buffer.from(decompressedBytes))
    console.log('decompressed!')
    
    // read nodes
    const directoryNodes = []
    const nodeCount = decompressedFile.readUInt32BE()
    for (let i = 0; i < nodeCount; i++) {
        const node = {
            path: decompressedFile.readStringNT(),
            offset: decompressedFile.readUInt32BE(),
            size: decompressedFile.readUInt32BE()
        }
        directoryNodes.push(node);
    }
    console.log(directoryNodes)
    console.log(decompressedFile.readOffset - uncompressedBlocksInfoSize)

    // dump nodes out
    for (let node of directoryNodes) {
        console.log('reading file', node.path, 'at offset', node.offset)
        decompressedFile.readOffset = node.offset
        await fs.promises.mkdir(path.dirname(OUTPUT_PATH_PREFIX + node.path), {recursive: true})
        await fs.promises.writeFile(OUTPUT_PATH_PREFIX + node.path, decompressedFile.readBuffer(node.size))
    }

    if (patchFileName) {
        let wereFilesModified = false
        for (let node of directoryNodes) {
            // file patching
            if (FILES_TO_REPLACE.includes(node.path)) {
                try {
                    console.log("patching file", node.path)
                    let replacementFile = await fs.promises.readFile(INPUT_PATH_PREFIX + node.path)
                    // console.log(replacementFile)
                    if (replacementFile.byteLength > node.size) {
                        console.warn("UNIMPLEMENTED: File size of replacement file is larger than the original, basic overwriting won't work.")
                    } else {
                        decompressedFile.writeOffset = node.offset
                        decompressedFile.writeBuffer(replacementFile)
                        console.log('patched the buffer!')
                        wereFilesModified = true
                    }
                } catch (err) {
                    console.error(err)
                    console.error("Failed to read file: " + node.path + ' does the file exist?')
                }
            }
        }
        
        if (wereFilesModified) {
            console.log("Compressing patched block..")
            let recompressedBytes = lzma.compress(decompressedFile.toBuffer())
            console.log('compressed!')
            let recompressedFile = Buffer.from(recompressedBytes)
            file.writeOffset = compressedBufferSeek
            file.writeBuffer(recompressedFile)
            file.length = file.writeOffset;
            file.writeOffset = fileSizeSeek
            file.writeUInt32BE(file.length)
            file.writeOffset = lastSceneCountSeek
            if (file.writeOffset == 0) throw "There isn't a scene in the header??"
            file.writeUInt32BE(recompressedBytes.byteLength)
            await fs.promises.writeFile(patchFileName, file.toBuffer())
            console.log("patched file successfully written.")
        } else {
            console.log("no files were modified. not writing.")
        }

    }
};

unpack('./Fortress-Web.unity3d', './Fortress-Hydar.unity3d')
// repack('output', './Fortress-Hydar.unity3d', "5.x.x", "5.1.3f1")