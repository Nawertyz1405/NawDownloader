"""Generate an unsigned, deterministic Shortcuts workflow using only stdlib."""
from pathlib import Path
import plistlib, uuid

import os
# Backend used by the shortcut. Default stays Render (signed Beta 5 hash depends on it). To point a build at
# the Cloudflare edge Worker: NAW_API_BASE=https://<worker>.workers.dev/api/ python3 ios/build.py
API = os.environ.get('NAW_API_BASE', 'https://naw-downloader-api.onrender.com/api/')
if not (API.startswith('https://') and API.endswith('/api/')):
    raise SystemExit('NAW_API_BASE must be an https URL ending in /api/')
A = []
HAS_VALUE = 100
IS_EMPTY = 101
def uid(label):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, API+str(len(A))+label)).upper()
def token(value):
    return dict(WFSerializationType='WFTextTokenAttachment',Value=value)
def var(name):
    return token(dict(Type='Variable',VariableName=name))
def cast(v,cls):
    return token(dict(v['Value'],Aggrandizements=[dict(Type='WFCoercionVariableAggrandizement',CoercionItemClass='WF'+cls+'ContentItem')]))
def text(*parts):
    s=''; refs={}
    for p in parts:
        if isinstance(p,str): s+=p
        else:
            refs['{%d, 1}'%(len(s.encode('utf-16-le'))//2)]=p['Value']
            s+='\ufffc'
    return dict(WFSerializationType='WFTextTokenString',Value=dict(string=s,attachmentsByRange=refs))
def act(name,**p):
    u=uid(name)
    A.append(dict(WFWorkflowActionIdentifier='is.workflow.actions.'+name,
                  WFWorkflowActionParameters=dict(p,UUID=u)))
    return token(dict(Type='ActionOutput',OutputUUID=u,OutputName='Kết quả'))
def put(name,v,append=False):
    act('appendvariable' if append else 'setvariable',WFVariableName=name,WFInput=v)
def get(v,k): return act('getvalueforkey',WFInput=v,WFDictionaryKey=k)
def count(v): return act('count',Input=v,WFCountType='Items')
def match(v,pattern): return act('text.match',text=text(v),WFMatchTextPattern=pattern,WFMatchTextCaseSensitive=False)
def group(name,**p):
    g=(name,uid('group'))
    mode(g,0,**p)
    return g
def mode(g,n,**p):
    return act(g[0],GroupingIdentifier=g[1],WFControlFlowMode=n,**p)
def cond(v,value=None,op=4):
    p={}
    if isinstance(value,int):
        v=cast(v,'Number')
        p['WFNumberValue']=value
    elif value is not None:
        v=cast(v,'String')
        p['WFConditionalActionString']=value
    return group('conditional',WFInput=dict(Type='Variable',Variable=v),WFCondition=op,**p)
def end(g): return mode(g,2)
def stop(msg):
    act('alert',WFAlertActionTitle='Naw Downloader',WFAlertActionMessage=msg,WFAlertActionCancelButtonShown=False)
    act('exit')
def require(v,msg):
    g=cond(v,op=IS_EMPTY); stop(msg); end(g)
def check(v,value,msg):
    require(v,msg)
    g=cond(v,value,5); stop(msg); end(g)
def notify(msg):
    act('notification',WFNotificationActionTitle='Naw Downloader',WFNotificationActionBody=msg)
def choose(values,prompt,multi=False):
    if isinstance(values,str):
        values=act('text.split',text=text(values),WFTextSeparator='New Lines')
    return act('choosefromlist',WFInput=values,WFChooseFromListActionPrompt=prompt,
               WFChooseFromListActionSelectMultiple=multi,WFChooseFromListActionSelectAll=False)
def number(v): return dict(WFItemType=3,WFValue=text(v))
def post(path,ids=()):
    fields=[dict(WFKey=text(k),WFItemType=0,WFValue=text(var(k))) for k in
            (['url'] if path=='inspect' else ['url','snapshotId'])]
    if len(ids)==1: fields.append(dict(number(ids[0]),WFKey=text('index')))
    if len(ids)>1:
        fields.append(dict(WFKey=text('indices'),WFItemType=2,WFValue=dict(
            WFSerializationType='WFArrayParameterState',Value=list(map(number,ids)))))
    return act('downloadurl',WFURL=API+path,WFHTTPMethod='POST',WFHTTPBodyType='JSON',
               WFJSONValues=dict(WFSerializationType='WFDictionaryFieldValue',
                                 Value=dict(WFDictionaryFieldValueItems=fields)))
def errors(d,default,codes):
    err=get(d,'error')
    for code,msg in codes.items():
        g=cond(err,code);stop(msg);end(g)
    stop(default)
def extension(f):
    return token(dict(f['Value'],Aggrandizements=[
        dict(Type='WFCoercionVariableAggrandizement',CoercionItemClass='WFGenericFileContentItem'),
        dict(Type='WFPropertyVariableAggrandizement',PropertyName='File Extension',PropertyUserInfo='WFFileExtensionProperty')]))
def download(kind,pattern,ids=()):
    f=post('download/'+kind,ids)
    ext=extension(f)
    bad=cond(match(ext,pattern),op=IS_EMPTY)
    js=cond(match(ext,'^json$'),op=HAS_VALUE)
    errors(act('detect.dictionary',WFInput=f),'Không tải được tệp từ nguồn công khai.',{
        'INSPECTION_EXPIRED':'Phiên tải đã hết hạn. Chạy lại phím tắt.',
        **({'VIDEO_METADATA_FAILED':'Không đọc được thông tin video.',
            'VIDEO_NO_CLEAN_SOURCE':'Không có bản video phù hợp để tải.',
            'VIDEO_DOWNLOAD_FAILED':'Nguồn chưa trả được tệp video.'} if kind=='video' else {}),
        **({'PHOTO_TIMEOUT':'Nguồn ảnh phản hồi quá lâu.',
            'PHOTO_NETWORK':'Không kết nối được nguồn ảnh.',
            'PHOTO_SERVER_ERROR':'Máy chủ chưa tải được ảnh gốc.'} if kind.startswith('image') else {}),
        kind.rstrip('s').replace('image','photo').upper()+'_BUSY':'Máy chủ đang bận. Thử lại sau.'})
    end(js);stop('Không nhận được đúng định dạng tệp.');end(bad)
    return f

# Match directly in the iOS share payload. No-input handling belongs to Shortcuts.
shared=token(dict(Type='ExtensionInput'))
URL_PATTERN=r"""(?i)https://(?:(?:(?:www|vm|vt)\.)?tiktok\.com|(?:(?:www|v|m)\.)?douyin\.com|(?:www\.)?iesdouyin\.com)/[^\s<>"，。；、！？【】]+(?<![.,;!?)])"""
links=match(shared,URL_PATTERN)
require(links,'Cần liên kết TikTok hoặc Douyin công khai.')
# Normalize multi-line input without forwarding captions or clipboard contents.
def lines(v):
    return act('text.combine',**{'Show-text':True},text=v,WFTextSeparator='New Lines')
def unique(v):
    # Case-sensitive URL paths. Only full lines can be duplicates.
    return match(lines(v),r'(?m)^(?-i:(https://[^\r\n]+)$(?![\s\S]*^\1$))')
def run_batch(urls):
    total=count(urls)
    put('NawCount',act('number',WFNumberActionNumber='0'))
    put('NawHashes',act('gettext',WFTextActionText='start'))
    pairs=match(lines(urls),r'https://[^\r\n]+(?:\r?\nhttps://[^\r\n]+)?')
    outer=group('repeat.each',WFInput=pairs)
    field=dict(WFKey=text('urls'),WFItemType=0,WFValue=text(var('Repeat Item')))
    archive=act('downloadurl',WFURL=API+'download/videos',WFHTTPMethod='POST',
        WFHTTPBodyType='JSON',WFJSONValues=dict(WFSerializationType='WFDictionaryFieldValue',
        Value=dict(WFDictionaryFieldValueItems=[field])))
    # A failed pair returns JSON. Ignore it and proceed with the remaining pairs.
    valid=cond(match(extension(archive),'^zip$'),op=HAS_VALUE)
    files=act('unzip',WFArchive=archive)
    inner=group('repeat.each',WFInput=files)
    movie=var('Repeat Item 2')
    mp4=cond(match(extension(movie),'^mp4$'),op=HAS_VALUE)
    digest=act('hash',WFInput=movie,WFHashType='SHA256')
    fresh=cond(match(var('NawHashes'),text('(?m)^',digest,'$')),op=IS_EMPTY)
    act('savetocameraroll',WFInput=movie)
    put('NawHashes',act('gettext',WFTextActionText=text(var('NawHashes'),'\n',digest)))
    put('NawCount',act('math',WFMathOperation='+',WFInput=var('NawCount'),WFMathOperand=1))
    end(fresh);end(mp4);act('nothing');end(inner);end(valid);act('nothing');end(outer)
    notify(text('Đã lưu ',var('NawCount'),' video từ ',total,' liên kết.'))
    act('exit')

multiple=cond(count(links),1,2)
run_batch(unique(links))
end(multiple)
put('url',act('getitemfromlist',WFInput=links,WFItemSpecifier='First Item'))
initial=act('detect.dictionary',WFInput=post('inspect'))
put('inspection',initial)
# One recovery request only for a failed Douyin lookup without a session.
failed_lookup=cond(get(initial,'ok'),0)
missing=cond(get(initial,'snapshotId'),op=IS_EMPTY)
temporary=cond(get(initial,'error'),'DOUYIN_PUBLIC_METADATA_UNAVAILABLE')
put('inspection',act('detect.dictionary',WFInput=post('inspect')))
end(temporary);end(missing);end(failed_lookup)
response=var('inspection')
ok=get(response,'ok')
require(ok,'Phản hồi thiếu trạng thái.')
failed=cond(ok,1,5)
errors(response,'Không đọc được bài đăng công khai.',{
    'UPSTREAM_RESTRICTED':'Nguồn hạn chế truy cập. Chưa thể đọc bài đăng này.',
    'EXTRACTOR_TIMEOUT':'Máy chủ phản hồi quá lâu. Thử lại sau.',
    'DOUYIN_PUBLIC_METADATA_UNAVAILABLE':'Douyin chưa cung cấp danh sách ảnh.'})
end(failed)
items=get(response,'items');require(items,'Bài đăng không có nội dung.')
snap=get(response,'snapshotId');require(snap,'Thiếu phiên tải. Hãy thử lại.');put('snapshotId',snap)
platform=get(response,'platform')
kind=get(response,'detectedType')
video=cond(kind,'video')
require(match(platform,'^(tiktok|douyin)$'),'Chưa hỗ trợ video của nguồn này.')
first=act('getitemfromlist',WFInput=items,WFItemSpecifier='First Item')
check(get(first,'kind'),'video','Bài đăng không có video.')
# Video metadata marks downloadable=false even on successful downloads.
# The dedicated endpoints independently validate eligibility.
queue_label='Gom video vào bảng nhớ tạm'
menu=choose('Tải video\nTải âm thanh\n'+queue_label,'Chọn định dạng')
queue=cond(menu,queue_label)
clip=act('getclipboard')
marker='Naw Downloader • Hàng đợi'
previous=cond(match(clip,'^Naw Downloader • Hàng đợi\\r?\\n'),op=HAS_VALUE)
put('NawList',act('gettext',WFTextActionText=text(clip,'\n',var('url'))))
mode(previous,1)
put('NawList',var('url'))
end(previous)
pending=unique(match(var('NawList'),URL_PATTERN))
new_clip=act('gettext',WFTextActionText=text(marker,'\n',lines(pending)))
act('setclipboard',WFInput=new_clip,WFLocalOnly=True)
notify(text('Đã gom ',count(pending),' link. Chạy Naw Downloader để tải cả danh sách.'))
act('exit')
end(queue)

v=cond(menu,'Tải video')
movie=download('video','^mp4$')
act('savetocameraroll',WFInput=movie);notify('Đã lưu 1 video vào Ảnh.')
mode(v,1)
audio=download('audio','^m4a$')
named=act('setitemname',WFInput=audio,WFName=text('Naw-',snap,'.m4a'))
act('documentpicker.save',WFInput=named,WFAskWhereToSave=False,WFSaveFileOverwrite=False,
    WFFileDestinationPath=text('Naw-',snap,'.m4a'))
notify('Đã lưu 1 tệp âm thanh trong Tệp.');end(v)
mode(video,1)
check(kind,'image','Chưa hỗ trợ loại bài đăng này.')
require(match(platform,'^(tiktok|douyin)$'),'Chỉ hỗ trợ ảnh TikTok và Douyin.')
loop=group('repeat.each',WFInput=items)
item=var('Repeat Item')
check(get(item,'kind'),'image','Album có nội dung chưa hỗ trợ.')
check(get(item,'downloadable'),1,'Album thiếu ảnh gốc. Không lưu ảnh thu nhỏ.')
idx=get(item,'index')
require(match(idx,r'^[1-9][0-9]*$'),'Thiếu số thứ tự ảnh hợp lệ.')
act('gettext',WFTextActionText=text('Ảnh ',idx))
labels=end(loop)
total=count(labels)
single=cond(total,1)
put('chosen',labels)
mode(single,1)
which=choose('Tải tất cả\nChọn ảnh',text('Bài đăng có ',total,' ảnh'))
all_photos=cond(which,'Tải tất cả')
put('chosen',labels);mode(all_photos,1)
put('chosen',choose(labels,'Chọn ảnh theo thứ tự trong bài',True))
end(all_photos);end(single)
require(var('chosen'),'Chưa chọn ảnh.')
joined=act('text.combine',**{'Show-text':True},text=var('chosen'),WFTextSeparator='New Lines')
dup=match(joined,r'(?m)^(Ảnh [0-9]+)$(?=[\s\S]*^\1$)')
bad=cond(dup,op=HAS_VALUE);stop('Danh sách có ảnh trùng.');end(bad)
# Douyin supplies originals with signed query strings and often a .image suffix.
# Match each selected index as a whole line, including sparse and two-digit IDs.
dy=cond(platform,'douyin')
each=group('repeat.each',WFInput=items)
index=get(item,'index')
selected=cond(match(joined,text('(?m)^Ảnh ',index,'$')),op=HAS_VALUE)
check(get(item,'originalSourceKind'),'douyin-post-image','Douyin chưa cung cấp ảnh gốc.')
original=get(item,'originalUrl')
require(original,'Không tìm thấy ảnh gốc Douyin.')
safe=match(original,r'\Ahttps://(?:[a-z0-9-]+\.)*douyinpic\.com/[^\s\\]+\Z')
require(safe,'Địa chỉ ảnh nằm ngoài nguồn Douyin đã kiểm tra.')
file=act('downloadurl',WFURL=text(safe),WFHTTPMethod='GET')
decoded=act('detect.images',WFInput=file)
check(count(decoded),1,'Douyin chưa trả về một ảnh hợp lệ.')
act('savetocameraroll',WFInput=decoded)
put('saved',act('gettext',WFTextActionText='1'),True)
end(selected);act('nothing');end(each)
mode(dy,1)
# Three 8 MiB originals fit the 28 MiB server budget.
chunks=match(joined,r'Ảnh [0-9]+(?:\s+Ảnh [0-9]+){0,2}')
outer=group('repeat.each',WFInput=chunks)
indices=match(item,r'[0-9]+')
size=count(indices)
photo=r'^(jpe?g|png|webp)$'
def save(f):
    require(match(extension(f),photo),'Tệp trong album không phải ảnh hợp lệ.')
    act('savetocameraroll',WFInput=f)
    put('saved',act('gettext',WFTextActionText='1'),True)
def batch(n):
    ids=[act('getitemfromlist',WFInput=indices,WFItemSpecifier='Item At Index',WFItemIndex=i+1) for i in range(n)]
    f=download('images','^zip$',ids)
    files=act('unzip',WFArchive=f)
    check(count(files),n,'Số ảnh trả về không khớp. Đã dừng tải.')
    inner=group('repeat.each',WFInput=files)
    save(var('Repeat Item 2'))
    act('nothing');end(inner)
one=cond(size,1)
save(download('image',photo,[act('getitemfromlist',WFInput=indices,WFItemSpecifier='First Item')]))
mode(one,1)
two=cond(size,2);batch(2);mode(two,1);batch(3);end(two);end(one)
act('nothing');end(outer);end(dy)
require(var('saved'),'Chưa lưu được ảnh nào.')
notify(text('Đã lưu ',count(var('saved')),' ảnh vào Ảnh.'))
end(video)
act('nothing')
workflow=dict(WFWorkflowName='Naw Downloader',WFWorkflowActions=A,
    WFWorkflowIcon=dict(WFWorkflowIconStartColor=431817727,WFWorkflowIconGlyphNumber=59693),
    WFWorkflowInputContentItemClasses=['WFURLContentItem','WFStringContentItem','WFSafariWebPageContentItem'],
    WFWorkflowNoInputBehavior=dict(Name='WFWorkflowNoInputBehaviorGetClipboard'),
    WFWorkflowTypes=['ActionExtension'],WFWorkflowHasShortcutInputVariables=True,
    WFWorkflowHasOutputFallback=False,WFWorkflowImportQuestions=[],
    WFWorkflowMinimumClientVersion=900,WFWorkflowMinimumClientVersionString='900',
    WFWorkflowClientVersion='2600')
if __name__=='__main__':
    out=Path('NawDownloader.shortcut')
    out.write_bytes(plistlib.dumps(workflow,fmt=plistlib.FMT_BINARY))
    assert plistlib.loads(out.read_bytes())==workflow
    print(out,len(A),'actions, unsigned')
